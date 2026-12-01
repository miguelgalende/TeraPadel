package com.TeraPadel.AplicacionReservaPadel.service;

import com.TeraPadel.AplicacionReservaPadel.exception.RecursoNoEncontradoException;
import com.TeraPadel.AplicacionReservaPadel.exception.ReservaConflictoException;
import com.TeraPadel.AplicacionReservaPadel.model.Club;
import com.TeraPadel.AplicacionReservaPadel.model.PartidoAbierto;
import com.TeraPadel.AplicacionReservaPadel.model.PartidoAbierto.Estado;
import com.TeraPadel.AplicacionReservaPadel.model.PartidoAbierto.Nivel;
import com.TeraPadel.AplicacionReservaPadel.model.PartidoAbierto.Solicitud;
import com.TeraPadel.AplicacionReservaPadel.model.Pista;
import com.TeraPadel.AplicacionReservaPadel.model.Reserva;
import com.TeraPadel.AplicacionReservaPadel.model.Usuario;
import com.TeraPadel.AplicacionReservaPadel.repository.ClubMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.PistaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.UsuarioMongoRepository;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;
import org.bson.Document;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

@Service
public class PartidosAbiertos {
    private static final int TAMANO_PAGINA = 12;
    private static final int MAX_SOLICITUDES = 30;
    private static final String PARTIDO = "partidoAbierto";

    private final MongoTemplate mongo;
    private final UsuarioMongoRepository usuarios;
    private final ClubMongoRepository clubes;
    private final PistaMongoRepository pistas;

    public PartidosAbiertos(MongoTemplate mongo, UsuarioMongoRepository usuarios,
            ClubMongoRepository clubes, PistaMongoRepository pistas) {
        this.mongo = mongo;
        this.usuarios = usuarios;
        this.clubes = clubes;
        this.pistas = pistas;
    }

    public record Ficha(String id, String club, String pista, String direccion, LocalDateTime inicio,
            LocalDateTime fin, Nivel nivel, int plazasLibres, boolean propio, Estado miSolicitud) {}
    public record Listado(List<Ficha> partidos, boolean haySiguiente) {}
    public record SolicitudOrganizador(String id, String nombre, Estado estado) {}
    public record Gestion(boolean publicado, int plazas, Nivel nivel, int plazasLibres,
            List<SolicitudOrganizador> solicitudes) {}

    public Listado listar(String correo, int pagina, boolean misSolicitudes) {
        String usuario = correo == null ? null : usuario(correo);
        var filtro = futuras();
        if (misSolicitudes) {
            filtro.and(PARTIDO + ".solicitudes.usuario").is(usuario);
        } else {
            filtro.and(PARTIDO + ".publicado").is(true);
            filtro.andOperator(Criteria.expr(PartidosAbiertos::conPlazas));
        }
        var consulta = Query.query(filtro).with(Sort.by("inicioReserva", "_id"))
                .skip((long) pagina * TAMANO_PAGINA).limit(TAMANO_PAGINA + 1);
        var resultados = mongo.find(consulta, Reserva.class);
        boolean haySiguiente = resultados.size() > TAMANO_PAGINA;
        var reservas = resultados.subList(0, Math.min(TAMANO_PAGINA, resultados.size()));
        var porPista = new HashMap<String, Pista>();
        pistas.findAllById(reservas.stream().map(Reserva::getIdPista).distinct().toList())
                .forEach(pista -> porPista.put(pista.getIdPista(), pista));
        var porClub = new HashMap<String, Club>();
        clubes.findAllById(porPista.values().stream().map(Pista::getIdClub).distinct().toList())
                .forEach(club -> porClub.put(club.getIdClub(), club));
        var fichas = new ArrayList<Ficha>();
        for (var reserva : reservas) {
            var pista = porPista.get(reserva.getIdPista());
            var club = pista == null ? null : porClub.get(pista.getIdClub());
            if (club == null) continue;
            var partido = reserva.getPartidoAbierto();
            Estado miSolicitud = partido.solicitudes().stream().filter(s -> s.usuario().equals(usuario))
                    .map(Solicitud::estado).findFirst().orElse(null);
            fichas.add(new Ficha(reserva.getIdReserva(), club.getNombreClub(), pista.getNombrePista(),
                    club.getDireccionClub(), reserva.getInicioReserva(), reserva.getFinReserva(), partido.nivel(),
                    partido.publicado() ? partido.libres() : 0, reserva.getIdUsuario().equals(usuario), miSolicitud));
        }
        return new Listado(fichas, haySiguiente);
    }

    public Gestion gestionar(String id, String correo) {
        return gestion(propietaria(id, usuario(correo)).getPartidoAbierto());
    }

    public Gestion configurar(String id, String correo, boolean publicado, int plazas, Nivel nivel) {
        var reserva = propietaria(id, usuario(correo));
        var anterior = reserva.getPartidoAbierto();
        var solicitudes = anterior == null ? List.<Solicitud>of() : anterior.solicitudes();
        var cambio = nuevo(publicado, plazas, nivel, solicitudes);
        if (cambio.libres() < 0) throw conflicto("Ya has aceptado a más jugadores que las plazas indicadas.");
        guardar(reserva, cambio);
        return gestion(cambio);
    }

    public void solicitar(String id, String correo) {
        String jugador = usuario(correo);
        var reserva = vigente(id);
        var partido = publicado(reserva);
        if (reserva.getIdUsuario().equals(jugador)) throw conflicto("Ya eres quien organiza este partido.");
        if (partido.solicitudes().stream().anyMatch(s -> s.usuario().equals(jugador))) return;
        if (partido.libres() == 0) throw conflicto("El partido ya está completo.");
        if (partido.solicitudes().size() >= MAX_SOLICITUDES) {
            throw conflicto("El partido ha alcanzado el límite de solicitudes.");
        }
        var solicitudes = new ArrayList<>(partido.solicitudes());
        solicitudes.add(new Solicitud(UUID.randomUUID().toString(), jugador, Estado.PENDIENTE));
        guardar(reserva, nuevo(true, partido.plazas(), partido.nivel(), solicitudes));
    }

    public void retirar(String id, String correo) {
        String jugador = usuario(correo);
        var reserva = vigente(id);
        var partido = existente(reserva);
        var solicitudes = partido.solicitudes().stream()
                .filter(s -> !s.usuario().equals(jugador) || s.estado() == Estado.RECHAZADA).toList();
        if (solicitudes.size() != partido.solicitudes().size()) {
            guardar(reserva, nuevo(partido.publicado(), partido.plazas(), partido.nivel(), solicitudes));
        }
    }

    public Gestion decidir(String id, String solicitudId, String correo, boolean aceptar) {
        var reserva = propietaria(id, usuario(correo));
        var partido = existente(reserva);
        var solicitud = partido.solicitudes().stream().filter(s -> s.id().equals(solicitudId))
                .findFirst().orElseThrow(() -> new RecursoNoEncontradoException("Solicitud no encontrada."));
        Estado destino = aceptar ? Estado.ACEPTADA : Estado.RECHAZADA;
        if (solicitud.estado() == destino) return gestion(partido);
        if (solicitud.estado() != Estado.PENDIENTE) throw conflicto("Esta solicitud ya se ha resuelto.");
        if (aceptar && partido.libres() == 0) throw conflicto("Ya se han ocupado todas las plazas.");
        var solicitudes = partido.solicitudes().stream()
                .map(s -> s.id().equals(solicitudId) ? new Solicitud(s.id(), s.usuario(), destino) : s).toList();
        var cambio = nuevo(partido.publicado(), partido.plazas(), partido.nivel(), solicitudes);
        guardar(reserva, cambio);
        return gestion(cambio);
    }

    private Gestion gestion(PartidoAbierto partido) {
        if (partido == null) return new Gestion(false, 1, Nivel.CUALQUIERA, 1, List.of());
        var nombres = new HashMap<String, String>();
        usuarios.findAllById(partido.solicitudes().stream().map(Solicitud::usuario).toList())
                .forEach(usuario -> nombres.put(usuario.getIdUsuario(), usuario.getNombreUsuario()));
        var solicitudes = partido.solicitudes().stream().map(s -> new SolicitudOrganizador(
                s.id(), nombres.getOrDefault(s.usuario(), "Jugador"), s.estado())).toList();
        return new Gestion(partido.publicado(), partido.plazas(), partido.nivel(), partido.libres(), solicitudes);
    }

    private String usuario(String correo) {
        return usuarios.findByEmailUsuario(correo).map(Usuario::getIdUsuario)
                .orElseThrow(() -> new RecursoNoEncontradoException("Usuario no encontrado."));
    }

    private Reserva propietaria(String id, String usuario) {
        var reserva = mongo.findOne(Query.query(futuras().and("_id").is(id).and("idUsuario").is(usuario)), Reserva.class);
        if (reserva == null) throw noEncontrado();
        return reserva;
    }

    private Reserva vigente(String id) {
        var reserva = mongo.findOne(Query.query(futuras().and("_id").is(id)), Reserva.class);
        if (reserva == null) throw noEncontrado();
        return reserva;
    }

    private void guardar(Reserva reserva, PartidoAbierto cambio) {
        var anterior = reserva.getPartidoAbierto();
        var consulta = Query.query(futuras().and("_id").is(reserva.getIdReserva())
                .and("idPista").is(reserva.getIdPista()).and("finReserva").is(reserva.getFinReserva())
                .and(PARTIDO + ".revision").is(anterior == null ? null : anterior.revision())
                .andOperator(Criteria.where("inicioReserva").is(reserva.getInicioReserva())));
        if (mongo.updateFirst(consulta, Update.update(PARTIDO, cambio), Reserva.class).getModifiedCount() == 0) {
            throw conflicto("El partido cambió. Vuelve a cargar los datos.");
        }
    }

    private static PartidoAbierto nuevo(boolean publicado, int plazas, Nivel nivel, List<Solicitud> solicitudes) {
        return new PartidoAbierto(UUID.randomUUID().toString(), publicado, plazas, nivel, List.copyOf(solicitudes));
    }

    private static PartidoAbierto existente(Reserva reserva) {
        if (reserva.getPartidoAbierto() == null) throw noEncontrado();
        return reserva.getPartidoAbierto();
    }

    private static PartidoAbierto publicado(Reserva reserva) {
        var partido = existente(reserva);
        if (!partido.publicado()) throw noEncontrado();
        return partido;
    }

    private static Criteria futuras() {
        return Criteria.where("estadoReserva").nin("CANCELADA", "CANCELANDO")
                .and("inicioReserva").gt(Disponibilidad.ahora());
    }

    private static Document conPlazas() {
        var solicitudes = new Document("$ifNull", List.of("$partidoAbierto.solicitudes", List.of()));
        var aceptadas = new Document("$filter", new Document("input", solicitudes).append("as", "solicitud")
                .append("cond", new Document("$eq", List.of("$$solicitud.estado", Estado.ACEPTADA.name()))));
        return new Document("$lt", List.of(new Document("$size", aceptadas), "$partidoAbierto.plazas"));
    }

    private static RecursoNoEncontradoException noEncontrado() {
        return new RecursoNoEncontradoException("El partido ya no está disponible.");
    }

    private static ReservaConflictoException conflicto(String mensaje) {
        return new ReservaConflictoException(mensaje);
    }
}
