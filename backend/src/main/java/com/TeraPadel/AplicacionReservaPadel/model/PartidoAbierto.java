package com.TeraPadel.AplicacionReservaPadel.model;

import java.util.List;

public record PartidoAbierto(String revision, boolean publicado, int plazas, Nivel nivel, List<Solicitud> solicitudes) {
    public enum Nivel { INICIACION, INTERMEDIO, AVANZADO, CUALQUIERA }
    public enum Estado { PENDIENTE, ACEPTADA, RECHAZADA }

    public record Solicitud(String id, String usuario, Estado estado) {}

    public int libres() {
        return plazas - (int) solicitudes.stream().filter(s -> s.estado() == Estado.ACEPTADA).count();
    }
}
