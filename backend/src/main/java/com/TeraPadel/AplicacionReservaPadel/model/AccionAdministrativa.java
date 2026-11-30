package com.TeraPadel.AplicacionReservaPadel.model;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "auditoria")
public record AccionAdministrativa(@Id String id, Instant fecha, String actor, String accion, String club, String pista, String detalle) {}
