package com.TeraPadel.AplicacionReservaPadel.controller;

import com.TeraPadel.AplicacionReservaPadel.model.PartidoAbierto.Nivel;
import com.TeraPadel.AplicacionReservaPadel.service.PartidosAbiertos;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.security.Principal;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/partidos-abiertos")
public class PartidosAbiertosController {
    private final PartidosAbiertos partidos;

    public PartidosAbiertosController(PartidosAbiertos partidos) {
        this.partidos = partidos;
    }

    public record Configuracion(@NotNull Boolean publicado, @Min(1) @Max(3) int plazas, @NotNull Nivel nivel) {}
    public record Decision(@NotNull Boolean aceptar) {}

    @GetMapping
    public ResponseEntity<PartidosAbiertos.Listado> listar(@RequestParam(name = "pagina", defaultValue = "0") @Min(0) int pagina,
            Principal principal) {
        return sinCache(partidos.listar(principal == null ? null : principal.getName(), pagina, false));
    }

    @GetMapping("/mis-solicitudes")
    public ResponseEntity<PartidosAbiertos.Listado> misSolicitudes(
            @RequestParam(name = "pagina", defaultValue = "0") @Min(0) int pagina, Principal principal) {
        return sinCache(partidos.listar(principal.getName(), pagina, true));
    }

    @GetMapping("/{id}/gestion")
    public ResponseEntity<PartidosAbiertos.Gestion> gestionar(@PathVariable("id") String id, Principal principal) {
        return sinCache(partidos.gestionar(id, principal.getName()));
    }

    @PutMapping("/{id}/gestion")
    public ResponseEntity<PartidosAbiertos.Gestion> configurar(@PathVariable("id") String id,
            @Valid @RequestBody Configuracion datos, Principal principal) {
        return sinCache(partidos.configurar(id, principal.getName(), datos.publicado(), datos.plazas(), datos.nivel()));
    }

    @PutMapping("/{id}/solicitud")
    public ResponseEntity<Void> solicitar(@PathVariable("id") String id, Principal principal) {
        partidos.solicitar(id, principal.getName());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}/solicitud")
    public ResponseEntity<Void> retirar(@PathVariable("id") String id, Principal principal) {
        partidos.retirar(id, principal.getName());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/solicitudes/{solicitud}")
    public ResponseEntity<PartidosAbiertos.Gestion> decidir(@PathVariable("id") String id,
            @PathVariable("solicitud") String solicitud, @Valid @RequestBody Decision datos, Principal principal) {
        return sinCache(partidos.decidir(id, solicitud, principal.getName(), datos.aceptar()));
    }

    private static <T> ResponseEntity<T> sinCache(T datos) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(datos);
    }
}
