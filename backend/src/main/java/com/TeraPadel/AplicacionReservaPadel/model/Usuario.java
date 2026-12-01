package com.TeraPadel.AplicacionReservaPadel.model;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import lombok.Getter;
import lombok.Setter;


@Getter
@Setter
@Document(collection = "usuarios")
@CompoundIndex(name = "correo_usuarios_nuevos", def = "{'emailUsuario': 1}", unique = true,
        partialFilter = "{'correoVerificado': {'$type': 'bool'}}")
public class Usuario {

    @Id
    private String idUsuario;

    private String nombreUsuario;

    private String apellidosUsuario;

    private String telefonoUsuario;

    private String dniUsuario;

    private String emailUsuario;

    private String contraseñaUsuario;

    private String rolUsuario = "USER";

    private Boolean correoVerificado;

    @Indexed(sparse = true)
    private String verificacionHash;

    private Instant verificacionExpira;

    @Indexed(sparse = true)
    private String recuperacionHash;

    private Instant recuperacionExpira;

    private String versionCredencial;

    private java.util.List<String> clubesGestionados;

    public boolean correoPendiente() {
        return Boolean.FALSE.equals(correoVerificado);
    }
}
