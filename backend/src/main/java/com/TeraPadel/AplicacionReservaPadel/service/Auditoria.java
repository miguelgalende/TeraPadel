package com.TeraPadel.AplicacionReservaPadel.service;

import com.TeraPadel.AplicacionReservaPadel.model.AccionAdministrativa;
import java.time.Instant;
import org.slf4j.LoggerFactory;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.security.core.context.SecurityContextHolder;

public final class Auditoria {
    private Auditoria() {}

    public static void registrar(MongoTemplate mongo, String accion, String club, String pista, String detalle) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null) return;
        try {
            mongo.insert(new AccionAdministrativa(null, Instant.now(), auth.getName(), accion, club, pista, detalle));
        } catch (RuntimeException fallo) {
            LoggerFactory.getLogger(Auditoria.class).error("No se pudo guardar la acción administrativa {}", accion, fallo);
        }
    }
}
