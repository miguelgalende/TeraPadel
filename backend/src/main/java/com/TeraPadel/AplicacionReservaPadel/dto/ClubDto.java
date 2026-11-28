package com.TeraPadel.AplicacionReservaPadel.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ClubDto {

    private String idClub;

    @NotBlank(message = "El nombre del club es obligatorio")
    private String nombreClub;

    @NotBlank(message = "La dirección del club es obligatoria")
    private String direccionClub;

    @NotBlank(message = "El teléfono del club es obligatorio")
    private String telefonoClub;

    @NotBlank(message = "La imagen del club es obligatoria")
    private String imagenClub;

    @Email(message = "El email de contacto no es válido")
    private String emailContacto;

}
