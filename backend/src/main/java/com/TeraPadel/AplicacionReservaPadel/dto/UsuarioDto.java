package com.TeraPadel.AplicacionReservaPadel.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@AllArgsConstructor
public class UsuarioDto {

    private String idUsuario;
    private String nombreUsuario;
    private String apellidosUsuario;
    private String telefonoUsuario;
    private String emailUsuario;
    private String rolUsuario;
    private java.util.List<String> clubesGestionados;
}
