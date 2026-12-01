package com.TeraPadel.AplicacionReservaPadel.model;

import java.time.Instant;
import java.time.LocalDateTime;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "intentos_reserva")
@CompoundIndex(name = "intentos_reserva_pendientes", def = "{'expira': 1, 'creadoEn': 1}")
public record IntentoReserva(@Id String id, String reservaId, String usuario, Solicitud solicitud,
        Resultado resultado, Instant creadoEn, @Indexed(expireAfter = "0s") Instant expira) {
    public record Solicitud(String pista, String usuarioSolicitado, LocalDateTime inicio, LocalDateTime fin, String estado) {}

    public enum Resultado { PENDIENTE, CONFIRMADA, HORARIO_OCUPADO, PISTA_NO_ENCONTRADA }
}
