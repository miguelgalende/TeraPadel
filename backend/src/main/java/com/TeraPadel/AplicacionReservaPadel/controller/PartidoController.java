package com.TeraPadel.AplicacionReservaPadel.controller;

import com.TeraPadel.AplicacionReservaPadel.exception.RecursoNoEncontradoException;
import com.TeraPadel.AplicacionReservaPadel.model.Reserva;
import com.TeraPadel.AplicacionReservaPadel.repository.*;
import com.TeraPadel.AplicacionReservaPadel.service.Disponibilidad;
import java.security.Principal;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.*;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class PartidoController {
    private final MongoTemplate mongo;
    private final UsuarioMongoRepository usuarios;
    private final PistaMongoRepository pistas;
    private final ClubMongoRepository clubes;

    public PartidoController(MongoTemplate mongo, UsuarioMongoRepository usuarios,
            PistaMongoRepository pistas, ClubMongoRepository clubes) {
        this.mongo = mongo;
        this.usuarios = usuarios;
        this.pistas = pistas;
        this.clubes = clubes;
    }

    public record Partido(String club, String pista, String direccion, LocalDateTime inicio, LocalDateTime fin) {}

    @PostMapping("/reservas/{id}/enlace")
    public ResponseEntity<Map<String, String>> crear(@PathVariable("id") String id, Principal principal) {
        var propietario = propietario(id, principal);
        var activa = consultaActiva().and("_id").is(id).and("idUsuario").is(propietario);
        var reserva = mongo.findAndModify(Query.query(activa.and("enlacePublico").is(null)),
                Update.update("enlacePublico", UUID.randomUUID().toString()),
                FindAndModifyOptions.options().returnNew(true), Reserva.class);
        if (reserva == null) {
            reserva = mongo.findOne(Query.query(consultaActiva().and("_id").is(id).and("idUsuario").is(propietario)), Reserva.class);
        }
        if (reserva == null || reserva.getEnlacePublico() == null) throw noEncontrado();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("codigo", reserva.getEnlacePublico()));
    }

    @DeleteMapping("/reservas/{id}/enlace")
    public ResponseEntity<Void> revocar(@PathVariable("id") String id, Principal principal) {
        String propietario = propietario(id, principal);
        mongo.updateFirst(Query.query(Criteria.where("_id").is(id).and("idUsuario").is(propietario)),
                new Update().unset("enlacePublico"), Reserva.class);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/partidos/{codigo}")
    public ResponseEntity<Partido> abrir(@PathVariable("codigo") String codigo) {
        if (!codigo.matches("[0-9a-f-]{36}")) throw noEncontrado();
        var reserva = mongo.findOne(Query.query(consultaActiva().and("enlacePublico").is(codigo)), Reserva.class);
        if (reserva == null) throw noEncontrado();
        var pista = pistas.findById(reserva.getIdPista()).orElseThrow(PartidoController::noEncontrado);
        var club = clubes.findById(pista.getIdClub()).orElseThrow(PartidoController::noEncontrado);
        var partido = new Partido(club.getNombreClub(), pista.getNombrePista(), club.getDireccionClub(),
                reserva.getInicioReserva(), reserva.getFinReserva());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(partido);
    }

    private String propietario(String id, Principal principal) {
        var usuario = usuarios.findByEmailUsuario(principal.getName()).orElseThrow(PartidoController::noEncontrado);
        if (!mongo.exists(Query.query(Criteria.where("_id").is(id).and("idUsuario").is(usuario.getIdUsuario())), Reserva.class)) {
            throw noEncontrado();
        }
        return usuario.getIdUsuario();
    }

    private static Criteria consultaActiva() {
        return Criteria.where("estadoReserva").nin("CANCELADA", "CANCELANDO").and("finReserva").gt(Disponibilidad.ahora());
    }

    private static RecursoNoEncontradoException noEncontrado() {
        return new RecursoNoEncontradoException("El partido ya no está disponible.");
    }
}
