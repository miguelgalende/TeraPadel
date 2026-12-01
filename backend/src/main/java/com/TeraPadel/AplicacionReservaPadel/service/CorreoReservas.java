package com.TeraPadel.AplicacionReservaPadel.service;

import com.TeraPadel.AplicacionReservaPadel.model.*;
import com.TeraPadel.AplicacionReservaPadel.repository.PistaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.UsuarioMongoRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.*;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
public class CorreoReservas {
    private static final ZoneId ZONA = ZoneId.of("Europe/Madrid");
    private final MongoTemplate mongo;
    private final UsuarioMongoRepository usuarios;
    private final PistaMongoRepository pistas;
    private final ObjectProvider<JavaMailSender> correos;
    private final String remitente;
    private final boolean activo;

    public CorreoReservas(MongoTemplate mongo, UsuarioMongoRepository usuarios, PistaMongoRepository pistas,
            ObjectProvider<JavaMailSender> correos, @Value("${app.recuperacion.remitente:}") String remitente,
            @Value("${app.notificaciones.activas:false}") boolean activo) {
        this.mongo = mongo;
        this.usuarios = usuarios;
        this.pistas = pistas;
        this.correos = correos;
        this.remitente = remitente;
        this.activo = activo;
    }

    public static void reserva(MongoTemplate mongo, Reserva reserva) {
        try {
            reservaRecuperable(mongo, reserva);
        } catch (RuntimeException fallo) {
            LoggerFactory.getLogger(CorreoReservas.class).error("No se pudo guardar una notificación de reserva", fallo);
        }
    }

    static void reservaRecuperable(MongoTemplate mongo, Reserva reserva) {
        if (reserva == null || reserva.getIdReserva() == null || reserva.getInicioReserva() == null) return;
        var ahora = Instant.now();
        var recordatorio = reserva.getInicioReserva().atZone(ZONA).toInstant().minus(Duration.ofDays(1));
        if (!recordatorio.isAfter(ahora)) {
            recordatorio = reserva.getInicioReserva().atZone(ZONA).toInstant().minus(Duration.ofHours(2));
        }
        encolar(mongo, "CONFIRMACION", reserva.getIdReserva(), reserva.getIdPista(), reserva.getInicioReserva(), ahora);
        if (recordatorio.isAfter(ahora)) {
            encolar(mongo, "RECORDATORIO", reserva.getIdReserva(), reserva.getIdPista(), reserva.getInicioReserva(), recordatorio);
        }
    }

    public static void espera(MongoTemplate mongo, AvisoDisponibilidad aviso) {
        try {
            encolar(mongo, "FRANJA_LIBRE", aviso.id(), aviso.idPista(), aviso.inicio(), Instant.now());
        } catch (RuntimeException fallo) {
            LoggerFactory.getLogger(CorreoReservas.class).error("No se pudo guardar un aviso de lista de espera", fallo);
        }
    }

    private static void encolar(MongoTemplate mongo, String tipo, String referencia, String pista, java.time.LocalDateTime inicio, Instant fecha) {
        String id = tipo + ":" + referencia + ":" + pista + ":" + inicio;
        try {
            mongo.upsert(Query.query(Criteria.where("_id").is(id)), new Update()
                    .setOnInsert("tipo", tipo).setOnInsert("referencia", referencia).setOnInsert("pista", pista)
                    .setOnInsert("inicio", inicio).setOnInsert("enviarEn", fecha).setOnInsert("intentos", 0), NotificacionCorreo.class);
        } catch (DuplicateKeyException yaEncolada) {
            // Otra confirmación del mismo intento ya creó esta tarea.
        }
    }

    @Scheduled(fixedDelay = 30000, initialDelayString = "${app.notificaciones.arranque-ms:30000}")
    public void procesar() {
        if (!activo || remitente.isBlank()) return;
        var servicio = correos.getIfAvailable();
        if (servicio == null) return;
        for (int i = 0; i < 20; i++) {
            var ahora = Instant.now();
            var consulta = Query.query(Criteria.where("enviadoEn").is(null).and("enviarEn").lte(ahora).and("intentos").lt(5)
                    .orOperator(Criteria.where("reclamadoHasta").is(null), Criteria.where("reclamadoHasta").lt(ahora)))
                    .with(Sort.by("enviarEn"));
            var tarea = mongo.findAndModify(consulta, new Update().set("reclamadoHasta", ahora.plusSeconds(120)).inc("intentos", 1),
                    FindAndModifyOptions.options().returnNew(true), NotificacionCorreo.class);
            if (tarea == null) return;
            var id = Query.query(Criteria.where("_id").is(tarea.id()).and("reclamadoHasta").is(tarea.reclamadoHasta()));
            try {
                var mensaje = preparar(tarea);
                if (mensaje != null) servicio.send(mensaje);
                mongo.updateFirst(id, new Update().set("enviadoEn", Instant.now()).unset("reclamadoHasta"), NotificacionCorreo.class);
            } catch (RuntimeException fallo) {
                mongo.updateFirst(id, new Update().set("enviarEn", ahora.plusSeconds(900)).unset("reclamadoHasta"), NotificacionCorreo.class);
                LoggerFactory.getLogger(CorreoReservas.class).warn("No se pudo enviar una notificación de TeraPadel");
            }
        }
    }

    private SimpleMailMessage preparar(NotificacionCorreo tarea) {
        if (tarea.inicio() == null || !tarea.inicio().isAfter(Disponibilidad.ahora())) return null;
        String destinatario;
        String asunto;
        var pista = pistas.findById(tarea.pista()).map(Pista::getNombrePista).orElse("Pista de pádel");
        if ("FRANJA_LIBRE".equals(tarea.tipo())) {
            var aviso = mongo.findById(tarea.referencia(), AvisoDisponibilidad.class);
            if (aviso == null) return null;
            destinatario = aviso.usuario();
            asunto = "Se ha liberado una franja de tu lista de espera";
        } else {
            var reserva = mongo.findById(tarea.referencia(), Reserva.class);
            if (reserva == null || !tarea.inicio().equals(reserva.getInicioReserva()) || !tarea.pista().equals(reserva.getIdPista())
                    || "CANCELADA".equals(reserva.getEstadoReserva()) || "CANCELANDO".equals(reserva.getEstadoReserva())) return null;
            destinatario = usuarios.findById(reserva.getIdUsuario()).map(Usuario::getEmailUsuario).orElse(null);
            asunto = "RECORDATORIO".equals(tarea.tipo()) ? "Recordatorio de tu reserva de pádel" : "Tu reserva de pádel está confirmada";
        }
        if (destinatario == null || destinatario.isBlank()) return null;
        var mensaje = new SimpleMailMessage();
        mensaje.setFrom(remitente);
        mensaje.setTo(destinatario);
        mensaje.setSubject(asunto);
        mensaje.setText(pista + "\n" + tarea.inicio().toString().replace('T', ' ') + " (hora peninsular española)"
                + "\n\nConsulta los detalles en Mis reservas de TeraPadel.");
        return mensaje;
    }
}
