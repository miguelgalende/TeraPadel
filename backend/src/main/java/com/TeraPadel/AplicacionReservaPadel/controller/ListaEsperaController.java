package com.TeraPadel.AplicacionReservaPadel.controller;

import com.TeraPadel.AplicacionReservaPadel.exception.RecursoNoEncontradoException;
import com.TeraPadel.AplicacionReservaPadel.model.AvisoDisponibilidad;
import com.TeraPadel.AplicacionReservaPadel.repository.PistaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.service.Disponibilidad;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/lista-espera")
public class ListaEsperaController {
    private final MongoTemplate mongo;
    private final PistaMongoRepository pistas;

    public ListaEsperaController(MongoTemplate mongo, PistaMongoRepository pistas) {
        this.mongo = mongo;
        this.pistas = pistas;
    }

    public record Solicitud(String idPista, LocalDateTime inicio, int bloques) {}
    public record Vista(String id, String idPista, String nombrePista, LocalDateTime inicio, int bloques,
            boolean disponible, LocalDateTime notificadaEn) {}

    @PostMapping
    public ResponseEntity<Void> apuntar(Principal usuario, @RequestBody Solicitud datos) {
        var inicio = datos.inicio();
        int bloques = datos.bloques();
        var ahora = Disponibilidad.ahora();
        if (datos.idPista() == null || inicio == null || !inicio.isAfter(ahora)
                || bloques < 1 || bloques > 3 || inicio.getMinute() % 30 != 0 || inicio.getSecond() != 0 || inicio.getNano() != 0
                || inicio.plusMinutes(bloques * 30L).isAfter(inicio.toLocalDate().plusDays(1).atStartOfDay())) {
            throw new IllegalArgumentException("Selecciona un horario futuro de hasta tres bloques.");
        }
        var pista = pistas.findById(datos.idPista()).orElseThrow(() -> new RecursoNoEncontradoException("Pista no encontrada"));
        if (!Disponibilidad.programada(pista, inicio.toLocalDate(), Disponibilidad.bloques(inicio, bloques))) {
            throw new IllegalArgumentException("Esa franja está fuera del horario de la pista.");
        }
        String nombre = usuario.getName();
        String clave = String.join("|", nombre, datos.idPista(), inicio.toString(), Integer.toString(bloques));
        String id = UUID.nameUUIDFromBytes(clave.getBytes(StandardCharsets.UTF_8)).toString();
        var cambio = new Update().setOnInsert("usuario", nombre).setOnInsert("idPista", datos.idPista())
                .setOnInsert("inicio", inicio).setOnInsert("bloques", bloques);
        mongo.upsert(Query.query(Criteria.where("_id").is(id)), cambio, AvisoDisponibilidad.class);
        return ResponseEntity.noContent().build();
    }

    @GetMapping
    public List<Vista> listar(Principal usuario) {
        var ahora = Disponibilidad.ahora();
        var consulta = Query.query(Criteria.where("usuario").is(usuario.getName()).and("inicio").gt(ahora))
                .with(Sort.by("inicio"));
        var entradas = mongo.find(consulta, AvisoDisponibilidad.class);
        var porId = new HashMap<String, com.TeraPadel.AplicacionReservaPadel.model.Pista>();
        pistas.findAllById(entradas.stream().map(AvisoDisponibilidad::idPista).distinct().toList())
                .forEach(pista -> porId.put(pista.getIdPista(), pista));
        return entradas.stream().filter(aviso -> porId.containsKey(aviso.idPista())).map(aviso -> {
            var pista = porId.get(aviso.idPista());
            boolean libre = Disponibilidad.libre(pista, aviso.inicio(), aviso.bloques(), ahora);
            if (libre && aviso.notificadaEn() == null) {
                mongo.updateFirst(Query.query(Criteria.where("_id").is(aviso.id()).and("notificadaEn").is(null)),
                        Update.update("notificadaEn", ahora), AvisoDisponibilidad.class);
            }
            return new Vista(aviso.id(), aviso.idPista(), pista.getNombrePista(), aviso.inicio(), aviso.bloques(),
                    libre, libre && aviso.notificadaEn() == null ? ahora : aviso.notificadaEn());
        }).toList();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> quitar(Principal usuario, @PathVariable("id") String id) {
        mongo.remove(Query.query(Criteria.where("_id").is(id).and("usuario").is(usuario.getName())), AvisoDisponibilidad.class);
        return ResponseEntity.noContent().build();
    }
}
