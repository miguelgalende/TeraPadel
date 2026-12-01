package com.TeraPadel.AplicacionReservaPadel.dto;

import com.TeraPadel.AplicacionReservaPadel.service.PoliticaContrasena;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class RegistroRequest {

    @NotBlank(message = "El nombre es obligatorio")
    private String nombreUsuario;

    private String apellidosUsuario;

    @Pattern(regexp = "^$|^[0-9+ ]{9,15}$", message = "El teléfono no es válido")
    private String telefonoUsuario;

    @NotBlank(message = "El email es obligatorio")
    @Email(message = "El email no es válido")
    @Size(max = 254, message = "El email no puede superar 254 caracteres")
    private String emailUsuario;

    @NotBlank(message = "La contraseña es obligatoria")
    @Size(min = PoliticaContrasena.MINIMO, message = "La contraseña debe tener al menos 8 caracteres")
    private String contraseñaUsuario;
}
