package com.TeraPadel.AplicacionReservaPadel.service;

import com.TeraPadel.AplicacionReservaPadel.model.AvisoDisponibilidad;
import com.TeraPadel.AplicacionReservaPadel.model.Pista;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.slf4j.LoggerFactory;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.*;

public final class AvisosDeFranja {
    private AvisosDeFranja() {}

    public static void actualizar(MongoTemplate mongo, Pista pista, LocalDate dia) {
        if (pista == null) return;
        try {
            var ahora = Disponibilidad.ahora();
            var consulta = Query.query(Criteria.where("idPista").is(pista.getIdPista()).and("notificadaEn").is(null)
                    .and("inicio").gte(dia.atStartOfDay()).lt(dia.plusDays(1).atStartOfDay()));
            mongo.find(consulta, AvisoDisponibilidad.class).forEach(aviso -> {
                if (Disponibilidad.libre(pista, aviso.inicio(), aviso.bloques(), ahora)) notificar(mongo, aviso, ahora);
            });
        } catch (RuntimeException fallo) {
            LoggerFactory.getLogger(AvisosDeFranja.class).warn("No se pudieron actualizar los avisos de disponibilidad", fallo);
        }
    }

    public static void notificar(MongoTemplate mongo, AvisoDisponibilidad aviso, LocalDateTime ahora) {
        CorreoReservas.espera(mongo, aviso);
        mongo.updateFirst(Query.query(Criteria.where("_id").is(aviso.id()).and("notificadaEn").is(null)),
                Update.update("notificadaEn", ahora), AvisoDisponibilidad.class);
    }
}
