package com.TeraPadel.AplicacionReservaPadel.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.TeraPadel.AplicacionReservaPadel.model.Pista;
import com.TeraPadel.AplicacionReservaPadel.service.PistaService;
import com.TeraPadel.AplicacionReservaPadel.service.PermisosClub;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/pistas")
public class PistaController {

    private final PistaService pistaService;
    private final PermisosClub permisos;

    public PistaController(PistaService pistaService, PermisosClub permisos) {
        this.pistaService = pistaService;
        this.permisos = permisos;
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
        return ResponseEntity.ok(pistaService.crear(pista));
    }

    // Solo ADMIN (restringido en SecurityConfig).
    @DeleteMapping("/eliminar/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable String id) {
        permisos.verificarPista(id);
        pistaService.eliminar(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}")
    public Pista actualizar(@PathVariable String id, @RequestBody Pista datos) {
        permisos.verificarPista(id);
        return pistaService.actualizar(id, datos);
    }
}
