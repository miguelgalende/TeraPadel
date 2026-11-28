package com.TeraPadel.AplicacionReservaPadel.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class LoginRequest {

    @NotBlank(message = "El email es obligatorio")
    private String emailUsuario;

    @NotBlank(message = "La contraseña es obligatoria")
    private String contraseñaUsuario;
}
