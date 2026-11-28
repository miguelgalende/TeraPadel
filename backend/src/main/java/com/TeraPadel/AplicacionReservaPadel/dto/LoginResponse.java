package com.TeraPadel.AplicacionReservaPadel.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class LoginResponse {
    private String token;
    private UsuarioDto usuario;
}
