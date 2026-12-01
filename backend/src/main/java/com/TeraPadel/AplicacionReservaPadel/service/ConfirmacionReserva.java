package com.TeraPadel.AplicacionReservaPadel.service;

import com.TeraPadel.AplicacionReservaPadel.exception.RecursoNoEncontradoException;
import com.TeraPadel.AplicacionReservaPadel.exception.ReservaConflictoException;
import com.TeraPadel.AplicacionReservaPadel.model.IntentoReserva;
import com.TeraPadel.AplicacionReservaPadel.model.IntentoReserva.Resultado;
import com.TeraPadel.AplicacionReservaPadel.model.IntentoReserva.Solicitud;
import com.TeraPadel.AplicacionReservaPadel.model.Pista;
import com.TeraPadel.AplicacionReservaPadel.model.Reserva;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.Collections;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ConfirmacionReserva {
    private static final Logger LOG = LoggerFactory.getLogger(ConfirmacionReserva.class);
    private static final Duration RETENCION = Duration.ofDays(7);
    private final MongoTemplate mongo;

    public ConfirmacionReserva(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    public Reserva confirmar(String usuario, String clave, Solicitud solicitud) {
        if (!clave.matches("[!-~]{1,128}")) {
            throw new IllegalArgumentException("Idempotency-Key debe tener entre 1 y 128 caracteres ASCII visibles");
        }
        try {
            var intento = abrir(identificador(usuario, clave), usuario, solicitud);
            if (!intento.solicitud().equals(solicitud)) {
                throw new ReservaConflictoException("La Idempotency-Key ya se utilizó con otros datos de reserva");
            }
            return switch (resolver(intento)) {
                case CONFIRMADA -> {
                    var reserva = mongo.findById(intento.reservaId(), Reserva.class);
                    if (reserva == null) throw reintentar();
                    yield reserva;
                }
                case HORARIO_OCUPADO -> throw new ReservaConflictoException("Alguno de los horarios seleccionados ya está reservado ese día");
                case PISTA_NO_ENCONTRADA -> throw new RecursoNoEncontradoException("Pista no encontrada");
                case PENDIENTE -> throw reintentar();
            };
        } catch (DataAccessException fallo) {
            throw reintentar();
        }
    }

    private IntentoReserva abrir(String id, String usuario, Solicitud solicitud) {
        var consulta = Query.query(Criteria.where("_id").is(id));
        var datos = new Update().setOnInsert("reservaId", UUID.randomUUID().toString()).setOnInsert("usuario", usuario)
                .setOnInsert("solicitud", solicitud).setOnInsert("creadoEn", Instant.now())
                .setOnInsert("resultado", Resultado.PENDIENTE);
        try {
            return mongo.findAndModify(consulta, datos, FindAndModifyOptions.options().upsert(true).returnNew(true), IntentoReserva.class);
        } catch (DuplicateKeyException simultanea) {
            var existente = mongo.findById(id, IntentoReserva.class);
            if (existente != null) return existente;
            throw reintentar();
        }
    }

    private Resultado resolver(IntentoReserva intento) {
        var resultado = intento.resultado();
        if (resultado == Resultado.PENDIENTE) {
            boolean guardada = mongo.exists(Query.query(Criteria.where("_id").is(intento.reservaId())), Reserva.class);
            resultado = guardada ? Resultado.CONFIRMADA : decidir(intento);
            if (resultado == Resultado.CONFIRMADA) {
                guardarReserva(intento, guardada);
            }
            var pendiente = intentoVigente(intento).and("resultado").is(Resultado.PENDIENTE);
            mongo.updateFirst(Query.query(pendiente), Update.update("resultado", resultado), IntentoReserva.class);
        }
        if (intento.expira() == null) finalizar(intento);
        return resultado;
    }

    private Resultado decidir(IntentoReserva intento) {
        var solicitud = intento.solicitud();
        var dia = solicitud.inicio().toLocalDate();
        var ocupadasDia = "ocupadasPorDia." + dia;
        var marca = marca(intento);
        var bloques = Disponibilidad.bloques(solicitud.inicio(), (int) (Duration.between(solicitud.inicio(), solicitud.fin()).toMinutes() / 30));
        for (int i = 0; i < 16; i++) {
            var pista = mongo.findById(solicitud.pista(), Pista.class);
            // Leer el intento después de la pista. Si se limpia la marca entre ambas lecturas
            // y la escritura, el contador de la pista invalida la condición de la escritura.
            var vigente = mongo.findOne(Query.query(intentoVigente(intento)), IntentoReserva.class);
            if (vigente == null) throw reintentar();
            if (vigente.resultado() != Resultado.PENDIENTE) return vigente.resultado();
            if (pista == null) return Resultado.PISTA_NO_ENCONTRADA;

            var marcas = pista.getConfirmacionesReserva();
            var decision = marcas == null ? null : marcas.get(intento.reservaId());
            if (decision != null) return resultado(decision);
            var ocupadas = pista.getOcupadasPorDia() == null ? null : pista.getOcupadasPorDia().get(dia.toString());
            boolean libre = solicitud.inicio().isAfter(Disponibilidad.ahora()) && Disponibilidad.programada(pista, dia, bloques)
                    && Collections.disjoint(bloques, ocupadas == null ? List.of() : ocupadas);
            var sinCambios = Criteria.where("_id").is(pista.getIdPista())
                    .and(marca).exists(false).and("revisionConfirmaciones").is(pista.getRevisionConfirmaciones())
                    .and("horario").is(pista.getHorario()).and("horarioSemanal").is(pista.getHorarioSemanal())
                    .and("bloqueosPorDia").is(pista.getBloqueosPorDia()).and(ocupadasDia).is(ocupadas);
            var actualizacion = Update.update(marca, libre);
            if (libre) actualizacion.addToSet(ocupadasDia).each(bloques.toArray());
            if (mongo.updateFirst(Query.query(sinCambios), actualizacion, Pista.class).getModifiedCount() != 0) {
                return resultado(libre);
            }
        }
        throw reintentar();
    }

    private void guardarReserva(IntentoReserva intento, boolean guardada) {
        var datos = intento.solicitud();
        var reserva = new Reserva();
        reserva.setIdReserva(intento.reservaId());
        reserva.setIdUsuario(intento.usuario());
        reserva.setIdPista(datos.pista());
        reserva.setInicioReserva(datos.inicio());
        reserva.setFinReserva(datos.fin());
        reserva.setEstadoReserva(datos.estado());
        if (!guardada) {
            try {
                mongo.insert(reserva);
            } catch (DuplicateKeyException yaGuardada) {
                // El mismo intento ya insertó la reserva. No se repite la ocupación.
            }
        }
        CorreoReservas.reservaRecuperable(mongo, reserva);
    }

    private void finalizar(IntentoReserva intento) {
        String marca = marca(intento);
        var pista = Criteria.where("_id").is(intento.solicitud().pista()).and(marca).exists(true);
        mongo.updateFirst(Query.query(pista), new Update().unset(marca).inc("revisionConfirmaciones", 1), Pista.class);
        var sinCaducidad = intentoVigente(intento).and("expira").is(null);
        mongo.updateFirst(Query.query(sinCaducidad), Update.update("expira", Instant.now().plus(RETENCION)), IntentoReserva.class);
    }

    @Scheduled(fixedDelayString = "${app.reservas.recuperacion-ms:30000}",
            initialDelayString = "${app.reservas.recuperacion-arranque-ms:30000}")
    public void recuperarPendientes() {
        var consulta = Query.query(Criteria.where("expira").is(null)).with(Sort.by("creadoEn")).limit(50);
        for (var intento : mongo.find(consulta, IntentoReserva.class)) {
            try {
                resolver(intento);
            } catch (RuntimeException fallo) {
                LOG.warn("No se pudo completar un intento de reserva pendiente. Se volverá a intentar.", fallo);
            }
        }
    }

    private static Criteria intentoVigente(IntentoReserva intento) {
        return Criteria.where("_id").is(intento.id()).and("reservaId").is(intento.reservaId());
    }

    private static String marca(IntentoReserva intento) {
        return "confirmacionesReserva." + intento.reservaId();
    }

    private static Resultado resultado(boolean libre) {
        return libre ? Resultado.CONFIRMADA : Resultado.HORARIO_OCUPADO;
    }

    private static ResponseStatusException reintentar() {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Confirmación pendiente. Reintenta con la misma Idempotency-Key");
    }

    private static String identificador(String usuario, String clave) {
        try {
            var entrada = usuario.length() + ":" + usuario + clave;
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(entrada.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException fallo) {
            throw new IllegalStateException(fallo);
        }
    }
}
