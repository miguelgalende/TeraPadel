package com.TeraPadel.AplicacionReservaPadel.model;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "limites_correo_cuenta")
public record LimiteCorreoCuenta(@Id String id, int total, Instant ultimo, @Indexed(expireAfter = "0s") Instant expira) {}
