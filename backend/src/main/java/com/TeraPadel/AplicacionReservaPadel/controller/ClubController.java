package com.TeraPadel.AplicacionReservaPadel.controller;

import com.TeraPadel.AplicacionReservaPadel.dto.ClubDto;
import com.TeraPadel.AplicacionReservaPadel.service.ClubService;
import com.TeraPadel.AplicacionReservaPadel.service.PermisosClub;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/clubs")
public class ClubController {

    private final ClubService clubService;
    private final PermisosClub permisos;

    public ClubController(ClubService clubService, PermisosClub permisos) {
        this.clubService = clubService;
        this.permisos = permisos;
    }

    // Publico: cualquiera puede ver los clubs para explorar la app.
    @GetMapping("/listar")
    public ResponseEntity<Page<ClubDto>> listar(@PageableDefault(size = 20, sort = "nombreClub") Pageable pageable) {
        return ResponseEntity.ok(clubService.listar(pageable));
    }

    @GetMapping("/{idClub}")
    public ResponseEntity<ClubDto> obtenerPorId(@PathVariable String idClub) {
        return ResponseEntity.ok(clubService.obtenerPorId(idClub));
    }

    // Solo ADMIN (restringido en SecurityConfig).
    @PostMapping("/crear")
    public ResponseEntity<ClubDto> crear(@Valid @RequestBody ClubDto clubDto) {
        return ResponseEntity.ok(clubService.crear(clubDto));
    }

    // Solo ADMIN (restringido en SecurityConfig).
    @DeleteMapping("/eliminar/{idClub}")
    public ResponseEntity<Void> eliminar(@PathVariable String idClub) {
        clubService.eliminar(idClub);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{idClub}")
    public ClubDto actualizar(@PathVariable String idClub, @Valid @RequestBody ClubDto datos) {
        permisos.verificarClub(idClub);
        return clubService.actualizar(idClub, datos);
    }
}
