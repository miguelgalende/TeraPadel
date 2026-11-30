package com.TeraPadel.AplicacionReservaPadel.model;

import java.time.Instant;
import java.time.LocalDateTime;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "notificacionesCorreo")
public record NotificacionCorreo(@Id String id, String tipo, String referencia, String pista, LocalDateTime inicio,
        Instant enviarEn, Instant reclamadoHasta, Instant enviadoEn, int intentos) {}
