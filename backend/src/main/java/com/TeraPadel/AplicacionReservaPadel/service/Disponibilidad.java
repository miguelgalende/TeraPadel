package com.TeraPadel.AplicacionReservaPadel.service;

import com.TeraPadel.AplicacionReservaPadel.model.Pista;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.IntStream;

public final class Disponibilidad {
    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("HH:mm");

    private Disponibilidad() {}

    public static LocalDateTime ahora() {
        return LocalDateTime.now(ZoneId.of("Europe/Madrid"));
    }

    public static List<String> bloques(LocalDateTime inicio, int cantidad) {
        return IntStream.range(0, cantidad).mapToObj(i -> inicio.plusMinutes(i * 30L).format(HORA)).toList();
    }

    private static List<String> horario(Pista pista, LocalDate dia) {
        String semana = Integer.toString(dia.getDayOfWeek().getValue());
        var semanal = pista.getHorarioSemanal();
        return semanal == null ? pista.getHorario() : semanal.getOrDefault(semana, pista.getHorario());
    }

    public static boolean programada(Pista pista, LocalDate dia, List<String> bloques) {
        var horario = horario(pista, dia);
        var bloqueos = pista.getBloqueosPorDia();
        return (horario == null || horario.containsAll(bloques))
                && (bloqueos == null || bloqueos.getOrDefault(dia.toString(), List.of()).stream().noneMatch(bloques::contains));
    }

    public static boolean libre(Pista pista, LocalDateTime inicio, int cantidad, LocalDateTime ahora) {
        if (!inicio.isAfter(ahora) || inicio.plusMinutes(cantidad * 30L).isAfter(inicio.toLocalDate().plusDays(1).atStartOfDay())) return false;
        var dia = inicio.toLocalDate();
        var bloques = bloques(inicio, cantidad);
        var ocupadas = pista.getOcupadasPorDia();
        return horario(pista, dia) != null && programada(pista, dia, bloques)
                && (ocupadas == null || ocupadas.getOrDefault(dia.toString(), List.of()).stream().noneMatch(bloques::contains));
    }
}
