package com.TeraPadel.AplicacionReservaPadel.service;

import java.nio.charset.StandardCharsets;

public final class PoliticaContrasena {
    public static final int MINIMO = 8;
    public static final int MAX_BYTES = 72;

    private PoliticaContrasena() {}

    public static boolean superaLimiteBcrypt(String clave) {
        return clave.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES;
    }

    public static void validarLongitudBcrypt(String clave) {
        if (superaLimiteBcrypt(clave)) {
            throw new IllegalArgumentException("La contraseña no puede superar 72 bytes en UTF-8.");
        }
    }
}
