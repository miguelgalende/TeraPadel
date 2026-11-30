package com.TeraPadel.AplicacionReservaPadel.controller;

import com.TeraPadel.AplicacionReservaPadel.model.Usuario;
import com.TeraPadel.AplicacionReservaPadel.repository.UsuarioMongoRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.task.TaskExecutor;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.ResponseEntity;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/usuarios")
public class RecuperacionController {
    private static final SecureRandom ALEATORIO = new SecureRandom();
    private static final org.slf4j.Logger LOG = LoggerFactory.getLogger(RecuperacionController.class);
    private final UsuarioMongoRepository usuarios;
    private final MongoTemplate mongo;
    private final PasswordEncoder encoder;
    private final ObjectProvider<JavaMailSender> correo;
    private final TaskExecutor tareas;
    private final String remitente;
    private final String frontend;

    public RecuperacionController(UsuarioMongoRepository usuarios, MongoTemplate mongo, PasswordEncoder encoder,
            ObjectProvider<JavaMailSender> correo, @Qualifier("applicationTaskExecutor") TaskExecutor tareas,
            @Value("${app.recuperacion.remitente:}") String remitente,
            @Value("${app.recuperacion.frontend-url:http://localhost:3000}") String frontend) {
        this.usuarios = usuarios;
        this.mongo = mongo;
        this.encoder = encoder;
        this.correo = correo;
        this.tareas = tareas;
        this.remitente = remitente;
        this.frontend = frontend.replaceFirst("/+$", "");
    }

    public record Solicitud(@NotBlank @Email @Size(max = 254) String emailUsuario) {}
    public record Restablecimiento(@NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String token,
            @NotBlank @Size(min = 8, max = 72) String contraseñaUsuario) {}

    @PostMapping("/recuperar")
    public ResponseEntity<Void> solicitar(@Valid @RequestBody Solicitud datos) {
        JavaMailSender servicio = correo.getIfAvailable();
        if (remitente.isBlank() || servicio == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "La recuperación por correo aún no está configurada");
        }
        tareas.execute(() -> usuarios.findByEmailUsuario(datos.emailUsuario()).ifPresent(usuario -> enviar(servicio, usuario)));
        return ResponseEntity.accepted().build();
    }

    private void enviar(JavaMailSender servicio, Usuario usuario) {
        Instant ahora = Instant.now();
        Instant vencimiento = ahora.plusSeconds(1800);
        byte[] bytes = new byte[32];
        ALEATORIO.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Query disponible = Query.query(Criteria.where("_id").is(usuario.getIdUsuario())
                .orOperator(Criteria.where("recuperacionExpira").is(null),
                        Criteria.where("recuperacionExpira").lte(ahora.plusSeconds(1740))));
        String hash = huella(token);
        if (mongo.updateFirst(disponible, new Update().set("recuperacionHash", hash)
                .set("recuperacionExpira", vencimiento), Usuario.class).getModifiedCount() == 0) return;

        try {
            var mensaje = new SimpleMailMessage();
            mensaje.setFrom(remitente);
            mensaje.setTo(usuario.getEmailUsuario());
            mensaje.setSubject("Restablece tu contraseña de TeraPadel");
            mensaje.setText("Este enlace vence en 30 minutos:\n" + frontend + "/restablecer-contrasena#token=" + token
                    + "\n\nPuedes ignorar este mensaje si no solicitaste el cambio.");
            servicio.send(mensaje);
        } catch (org.springframework.mail.MailException error) {
            mongo.updateFirst(Query.query(Criteria.where("_id").is(usuario.getIdUsuario()).and("recuperacionHash").is(hash)),
                    new Update().unset("recuperacionHash").unset("recuperacionExpira"), Usuario.class);
            LOG.warn("No se pudo enviar un correo de recuperación de TeraPadel");
        }
    }

    @PostMapping("/restablecer")
    public ResponseEntity<Void> restablecer(@Valid @RequestBody Restablecimiento datos) {
        if (datos.contraseñaUsuario().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("La contraseña es demasiado larga");
        }
        String hash = huella(datos.token());
        Query vigente = Query.query(Criteria.where("recuperacionHash").is(hash).and("recuperacionExpira").gt(Instant.now()));
        if (!mongo.exists(vigente, Usuario.class)) throw enlaceInvalido();

        var cambios = new Update().set("contraseñaUsuario", encoder.encode(datos.contraseñaUsuario()))
                .set("versionCredencial", UUID.randomUUID().toString())
                .unset("recuperacionHash").unset("recuperacionExpira");
        Query vigenteAlGuardar = Query.query(Criteria.where("recuperacionHash").is(hash).and("recuperacionExpira").gt(Instant.now()));
        if (mongo.updateFirst(vigenteAlGuardar, cambios, Usuario.class).getModifiedCount() == 0) throw enlaceInvalido();
        return ResponseEntity.noContent().build();
    }

    private static IllegalArgumentException enlaceInvalido() {
        return new IllegalArgumentException("El enlace no es válido o ha caducado");
    }

    private static String huella(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }
}
