package com.TeraPadel.AplicacionReservaPadel.controller;

import com.TeraPadel.AplicacionReservaPadel.dto.*;
import com.TeraPadel.AplicacionReservaPadel.service.ReservaService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/reservas")
public class ReservaController {

    private final ReservaService reservaService;

    public ReservaController(ReservaService reservaService) {
        this.reservaService = reservaService;
    }

    @PostMapping("/crear")
    public ResponseEntity<ReservaDto> crearReserva(@Valid @RequestBody PeticionCreacionReserva peticion,
            @RequestHeader(name = "Idempotency-Key", required = false) String clave) {
        return ResponseEntity.ok(clave == null ? reservaService.grabar(peticion) : reservaService.grabar(peticion, clave));
    }

    @GetMapping("/listar")
    public ResponseEntity<Page<ReservaDto>> listarReservas(
            @PageableDefault(size = 20, sort = "inicioReserva") Pageable pageable) {
        return ResponseEntity.ok(reservaService.listar(pageable));
    }

    @PutMapping("/actualizar")
    public ResponseEntity<ReservaDto> actualizarReserva(@Valid @RequestBody PeticionActualizacionReserva peticion) {
        return ResponseEntity.ok(reservaService.actualizar(peticion));
    }

    @DeleteMapping("/eliminar/{id}")
    public ResponseEntity<Void> eliminarReserva(@PathVariable String id) {
        reservaService.eliminar(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/usuario/{idUsuario}")
    public ResponseEntity<Page<ReservaDto>> listarReservasPorUsuario(@PathVariable String idUsuario,
            @PageableDefault(size = 20, sort = "inicioReserva") Pageable pageable) {
        return ResponseEntity.ok(reservaService.listarPorUsuario(idUsuario, pageable));
    }

}
