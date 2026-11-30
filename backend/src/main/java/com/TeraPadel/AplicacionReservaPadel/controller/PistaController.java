package com.TeraPadel.AplicacionReservaPadel.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.TeraPadel.AplicacionReservaPadel.model.Pista;
import com.TeraPadel.AplicacionReservaPadel.service.PistaService;
import com.TeraPadel.AplicacionReservaPadel.service.PermisosClub;
import com.TeraPadel.AplicacionReservaPadel.service.Auditoria;
import org.springframework.data.mongodb.core.MongoTemplate;
import java.util.Objects;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/pistas")
public class PistaController {

    private final PistaService pistaService;
    private final PermisosClub permisos;
    private final MongoTemplate mongo;

    public PistaController(PistaService pistaService, PermisosClub permisos, MongoTemplate mongo) {
        this.pistaService = pistaService;
        this.permisos = permisos;
        this.mongo = mongo;
    }

    // Publico: se necesita para ver horarios disponibles antes de reservar.
    @GetMapping("/{id}")
    public ResponseEntity<Pista> obtenerPorId(@PathVariable String id) {
        return ResponseEntity.ok(pistaService.obtenerPorId(id));
    }

    @GetMapping("/club/{idClub}")
    public List<Pista> listarPorClub(@PathVariable String idClub) {
        return pistaService.listarPorClub(idClub);
    }

    // Solo ADMIN (restringido en SecurityConfig).
    @PostMapping("/crear")
    public ResponseEntity<Pista> crear(@Valid @RequestBody Pista pista) {
        permisos.verificarClub(pista.getIdClub());
        Pista creada = pistaService.crear(pista);
        Auditoria.registrar(mongo, "PISTA_CREADA", creada.getIdClub(), creada.getIdPista(), creada.getNombrePista());
        return ResponseEntity.ok(creada);
    }

    // Solo ADMIN (restringido en SecurityConfig).
    @DeleteMapping("/eliminar/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable String id) {
        permisos.verificarPista(id);
        Pista pista = pistaService.obtenerPorId(id);
        pistaService.eliminar(id);
        Auditoria.registrar(mongo, "PISTA_ELIMINADA", pista.getIdClub(), id, pista.getNombrePista());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}")
    public Pista actualizar(@PathVariable String id, @RequestBody Pista datos) {
        permisos.verificarPista(id);
        Pista anterior = pistaService.obtenerPorId(id);
        Pista pista = pistaService.actualizar(id, datos);
        boolean horario = !Objects.equals(anterior.getHorarioSemanal(), pista.getHorarioSemanal())
                || !Objects.equals(anterior.getBloqueosPorDia(), pista.getBloqueosPorDia());
        Auditoria.registrar(mongo, horario ? "HORARIO_MODIFICADO" : "PISTA_EDITADA", pista.getIdClub(), id, pista.getNombrePista());
        return pista;
    }
}
