package com.TeraPadel.AplicacionReservaPadel.controller;

import com.TeraPadel.AplicacionReservaPadel.repository.PistaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.service.Disponibilidad;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/pistas")
public class DisponibilidadController {
    private final PistaMongoRepository pistas;

    public DisponibilidadController(PistaMongoRepository pistas) {
        this.pistas = pistas;
    }

    public record Coincidencia(String idPista, String idClub, String hora) {}

    @GetMapping("/disponibilidad")
    public List<Coincidencia> buscar(@RequestParam("fecha") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha,
            @RequestParam("desde") @DateTimeFormat(iso = DateTimeFormat.ISO.TIME) LocalTime desde,
            @RequestParam("bloques") int bloques) {
        var ahora = Disponibilidad.ahora();
        if (bloques < 1 || bloques > 3 || desde.getMinute() % 30 != 0 || desde.getSecond() != 0 || desde.getNano() != 0) {
            throw new IllegalArgumentException("Selecciona de uno a tres bloques y una hora en punto o y media.");
        }
        if (fecha.isBefore(ahora.toLocalDate())) throw new IllegalArgumentException("Elige una fecha actual o futura.");
        var resultado = new ArrayList<Coincidencia>();
        for (var pista : pistas.findAll()) {
            if (pista.getIdClub() == null) continue;
            for (var inicio = fecha.atTime(desde); inicio.toLocalDate().equals(fecha); inicio = inicio.plusMinutes(30)) {
                if (Disponibilidad.libre(pista, inicio, bloques, ahora)) {
                    resultado.add(new Coincidencia(pista.getIdPista(), pista.getIdClub(), inicio.toLocalTime().toString()));
                    break;
                }
            }
        }
        return resultado;
    }
}
