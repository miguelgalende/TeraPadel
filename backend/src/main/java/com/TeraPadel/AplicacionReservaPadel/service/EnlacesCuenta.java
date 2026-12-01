package com.TeraPadel.AplicacionReservaPadel.service;

import com.TeraPadel.AplicacionReservaPadel.model.LimiteCorreoCuenta;
import com.TeraPadel.AplicacionReservaPadel.model.Usuario;
import com.TeraPadel.AplicacionReservaPadel.repository.UsuarioMongoRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EnlacesCuenta {
    private static final Logger LOG = LoggerFactory.getLogger(EnlacesCuenta.class);
    private static final SecureRandom ALEATORIO = new SecureRandom();
    private static final Pattern FORMATO_TOKEN = Pattern.compile("[A-Za-z0-9_-]{43}");
    private static final Duration PAUSA = Duration.ofMinutes(1);
    private static final int MAX_POR_HORA = 5;

    private enum Finalidad {
        VERIFICACION("verificacionHash", "verificacionExpira", Duration.ofDays(1), "/verificar-correo",
                "Verifica tu correo de TeraPadel", "24 horas", "Si no creaste esta cuenta, ignora el mensaje."),
        RECUPERACION("recuperacionHash", "recuperacionExpira", Duration.ofMinutes(30), "/restablecer-contrasena",
                "Restablece tu contraseña de TeraPadel", "30 minutos", "Si no solicitaste el cambio, ignora el mensaje.");

        private final String hash;
        private final String expira;
        private final Duration duracion;
        private final String ruta;
        private final String asunto;
        private final String plazo;
        private final String indicacion;

        Finalidad(String hash, String expira, Duration duracion, String ruta, String asunto, String plazo, String indicacion) {
            this.hash = hash;
            this.expira = expira;
            this.duracion = duracion;
            this.ruta = ruta;
            this.asunto = asunto;
            this.plazo = plazo;
            this.indicacion = indicacion;
        }
    }

    private final UsuarioMongoRepository usuarios;
    private final MongoTemplate mongo;
    private final PasswordEncoder encoder;
    private final ObjectProvider<JavaMailSender> correo;
    private final TaskExecutor tareas;
    private final String remitente;
    private final String frontend;
    private final String hostSmtp;

    public EnlacesCuenta(UsuarioMongoRepository usuarios, MongoTemplate mongo, PasswordEncoder encoder,
            ObjectProvider<JavaMailSender> correo, @Qualifier("correoCuentaExecutor") TaskExecutor tareas,
            @Value("${app.recuperacion.remitente:}") String remitente,
            @Value("${app.recuperacion.frontend-url:http://localhost:3000}") String frontend,
            @Value("${spring.mail.host:}") String hostSmtp) {
        this.usuarios = usuarios;
        this.mongo = mongo;
        this.encoder = encoder;
        this.correo = correo;
        this.tareas = tareas;
        this.remitente = remitente;
        this.frontend = frontend.replaceFirst("/+$", "");
        this.hostSmtp = hostSmtp;
    }

    public void comprobarCorreoParaRegistro() {
        if (servicioCorreo() == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "El registro por correo aún no está configurado.");
        }
    }

    public void enviarAlRegistrar(Usuario nuevo) {
        var servicio = servicioCorreo();
        if (servicio != null) {
            encolar(() -> {
                reservarEnvio(nuevo.getEmailUsuario(), Finalidad.VERIFICACION);
                emitir(servicio, nuevo, Finalidad.VERIFICACION);
            });
        }
    }

    public void solicitarVerificacion(String email) {
        solicitar(email, Finalidad.VERIFICACION);
    }

    public void solicitarRecuperacion(String email) {
        solicitar(email, Finalidad.RECUPERACION);
    }

    private void solicitar(String email, Finalidad finalidad) {
        var servicio = servicioCorreo();
        if (servicio == null) return;
        encolar(() -> {
            if (reservarEnvio(email, finalidad)) {
                usuarios.findByEmailUsuario(email).ifPresent(usuario -> emitir(servicio, usuario, finalidad));
            }
        });
    }

    private boolean reservarEnvio(String email, Finalidad finalidad) {
        Instant ahora = Instant.now();
        Instant hora = ahora.truncatedTo(ChronoUnit.HOURS);
        String id = finalidad.name() + ":" + hora.getEpochSecond() + ":" + huella(email.toLowerCase(Locale.ROOT));
        var limite = Criteria.where("_id").is(id).andOperator(
                new Criteria().orOperator(Criteria.where("ultimo").exists(false), Criteria.where("ultimo").lte(ahora.minus(PAUSA))),
                new Criteria().orOperator(Criteria.where("total").exists(false), Criteria.where("total").lt(MAX_POR_HORA)));
        try {
            mongo.upsert(Query.query(limite), new Update().inc("total", 1).set("ultimo", ahora)
                    .setOnInsert("expira", hora.plus(1, ChronoUnit.HOURS)), LimiteCorreoCuenta.class);
            return true;
        } catch (DuplicateKeyException limiteAlcanzado) {
            // Una solicitud concurrente o una ventana agotada ya ocupa esta clave.
            return false;
        }
    }

    private void emitir(JavaMailSender servicio, Usuario usuario, Finalidad finalidad) {
        var cuenta = Criteria.where("_id").is(usuario.getIdUsuario());
        if (finalidad == Finalidad.VERIFICACION) {
            cuenta.and("correoVerificado").is(false).and(finalidad.hash).is(usuario.getVerificacionHash());
        } else {
            cuenta.and("versionCredencial").is(usuario.getVersionCredencial()).and(finalidad.hash).is(usuario.getRecuperacionHash());
        }

        byte[] bytes = new byte[32];
        ALEATORIO.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        String hash = huella(token);
        var nuevoEnlace = new Update().set(finalidad.hash, hash)
                .set(finalidad.expira, Instant.now().plus(finalidad.duracion));
        if (mongo.updateFirst(Query.query(cuenta), nuevoEnlace, Usuario.class).getModifiedCount() == 0) return;

        var mensaje = new SimpleMailMessage();
        mensaje.setFrom(remitente);
        mensaje.setTo(usuario.getEmailUsuario());
        mensaje.setSubject(finalidad.asunto);
        mensaje.setText("Este enlace vence en " + finalidad.plazo + ":\n" + frontend + finalidad.ruta + "#token=" + token
                + "\n\n" + finalidad.indicacion);
        try {
            servicio.send(mensaje);
        } catch (MailException error) {
            LOG.warn("No se pudo entregar un correo de cuenta de TeraPadel ({})", finalidad);
        }
    }

    public void verificar(String token) {
        var finalidad = Finalidad.VERIFICACION;
        String hash = huellaToken(token);
        var vigente = vigente(finalidad, hash).and("correoVerificado").is(false);
        if (mongo.updateFirst(Query.query(vigente), Update.update("correoVerificado", true), Usuario.class)
                .getModifiedCount() != 0) return;

        // Conservamos el hash de verificación para distinguir un enlace consumido.
        var usuario = mongo.findOne(Query.query(Criteria.where(finalidad.hash).is(hash)), Usuario.class);
        if (usuario == null) throw enlaceInvalido();
        if (!usuario.correoPendiente()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este enlace de verificación ya se usó.");
        }
        throw new ResponseStatusException(HttpStatus.GONE, "El enlace de verificación ha caducado.");
    }

    public void restablecer(String token, String clave) {
        PoliticaContrasena.validarLongitudBcrypt(clave);
        var finalidad = Finalidad.RECUPERACION;
        String hash = huellaToken(token);
        if (!mongo.exists(Query.query(vigente(finalidad, hash)), Usuario.class)) throw enlaceInvalido();
        var cambios = new Update().set("contraseñaUsuario", encoder.encode(clave))
                .set("versionCredencial", UUID.randomUUID().toString()).unset(finalidad.hash).unset(finalidad.expira);
        if (mongo.updateFirst(Query.query(vigente(finalidad, hash)), cambios, Usuario.class).getModifiedCount() == 0) {
            throw enlaceInvalido();
        }
    }

    private Criteria vigente(Finalidad finalidad, String hash) {
        return Criteria.where(finalidad.hash).is(hash).and(finalidad.expira).gt(Instant.now());
    }

    private JavaMailSender servicioCorreo() {
        return remitente.isBlank() || hostSmtp.isBlank() ? null : correo.getIfAvailable();
    }

    private void encolar(Runnable tarea) {
        try {
            tareas.execute(() -> {
                try {
                    tarea.run();
                } catch (RuntimeException error) {
                    LOG.warn("No se pudo procesar una solicitud de correo de TeraPadel");
                }
            });
        } catch (TaskRejectedException error) {
            LOG.warn("No hay capacidad para procesar un correo de cuenta de TeraPadel");
        }
    }

    private static String huellaToken(String token) {
        if (token == null || !FORMATO_TOKEN.matcher(token).matches()) throw enlaceInvalido();
        return huella(token);
    }

    private static ResponseStatusException enlaceInvalido() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "El enlace no es válido, ha caducado o ya se usó.");
    }

    private static String huella(String texto) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(texto.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }
}
