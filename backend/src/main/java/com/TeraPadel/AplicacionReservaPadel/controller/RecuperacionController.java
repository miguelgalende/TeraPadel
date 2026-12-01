package com.TeraPadel.AplicacionReservaPadel.controller;

import com.TeraPadel.AplicacionReservaPadel.service.EnlacesCuenta;
import com.TeraPadel.AplicacionReservaPadel.service.PoliticaContrasena;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/usuarios")
public class RecuperacionController {
    private final EnlacesCuenta enlaces;

    public RecuperacionController(EnlacesCuenta enlaces) {
        this.enlaces = enlaces;
    }

    public record Solicitud(@NotBlank @Email @Size(max = 254) String emailUsuario) {}
    public record Mensaje(String message) {}

    @Getter
    @Setter
    public static class Verificacion {
        private String token;
    }

    @Getter
    @Setter
    public static class Restablecimiento {
        private String token;

        @NotBlank(message = "La contraseña es obligatoria")
        @Size(min = PoliticaContrasena.MINIMO, max = PoliticaContrasena.MAX_BYTES,
                message = "La contraseña debe tener entre 8 y 72 caracteres")
        private String contraseñaUsuario;
    }

    @PostMapping("/recuperar")
    public ResponseEntity<Mensaje> solicitar(@Valid @RequestBody Solicitud datos) {
        enlaces.solicitarRecuperacion(datos.emailUsuario());
        return ResponseEntity.accepted().cacheControl(CacheControl.noStore())
                .body(new Mensaje("Si hay una cuenta asociada a ese correo, recibirás un enlace."));
    }

    @PostMapping("/restablecer")
    public ResponseEntity<Void> restablecer(@Valid @RequestBody Restablecimiento datos) {
        enlaces.restablecer(datos.getToken(), datos.getContraseñaUsuario());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/reenviar-verificacion")
    public ResponseEntity<Mensaje> reenviar(@Valid @RequestBody Solicitud datos) {
        enlaces.solicitarVerificacion(datos.emailUsuario());
        return ResponseEntity.accepted().cacheControl(CacheControl.noStore())
                .body(new Mensaje("Si hay una cuenta pendiente asociada a ese correo, recibirás un enlace."));
    }

    @PostMapping("/verificar-correo")
    public ResponseEntity<Void> verificar(@RequestBody Verificacion datos) {
        enlaces.verificar(datos.getToken());
        return ResponseEntity.noContent().build();
    }
}
