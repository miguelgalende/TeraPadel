package com.TeraPadel.AplicacionReservaPadel.model;

import java.time.LocalDateTime;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import com.fasterxml.jackson.annotation.JsonFormat;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Document(collection = "reservas")
@CompoundIndex(name = "partidos_publicados_por_fecha", def = "{'partidoAbierto.publicado': 1, 'inicioReserva': 1, '_id': 1}",
        partialFilter = "{'partidoAbierto.publicado': true}")
@CompoundIndex(name = "partidos_solicitados_por_fecha", def = "{'partidoAbierto.solicitudes.usuario': 1, 'inicioReserva': 1, '_id': 1}",
        partialFilter = "{'partidoAbierto.solicitudes.usuario': {'$exists': true}}")
public class Reserva {

    @Id
    private String idReserva;

    private String idUsuario;

    private String idPista;

    @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss")
    private LocalDateTime inicioReserva;

    @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss")
    private LocalDateTime finReserva;

    private String estadoReserva;
    private String enlacePublico;
    private PartidoAbierto partidoAbierto;

}
