package com.TeraPadel.AplicacionReservaPadel.model;

import java.time.LocalDateTime;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "listaEspera")
public record AvisoDisponibilidad(@Id String id, String usuario, String idPista, LocalDateTime inicio,
        int bloques, LocalDateTime notificadaEn) {}
