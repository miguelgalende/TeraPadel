package com.TeraPadel.AplicacionReservaPadel;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.TeraPadel.AplicacionReservaPadel.model.Usuario;
import com.TeraPadel.AplicacionReservaPadel.model.Reserva;
import com.TeraPadel.AplicacionReservaPadel.model.Club;
import com.TeraPadel.AplicacionReservaPadel.model.Pista;
import com.TeraPadel.AplicacionReservaPadel.model.PartidoAbierto;
import com.TeraPadel.AplicacionReservaPadel.model.LimiteCorreoCuenta;
import com.TeraPadel.AplicacionReservaPadel.model.IntentoReserva;
import com.TeraPadel.AplicacionReservaPadel.model.NotificacionCorreo;
import com.TeraPadel.AplicacionReservaPadel.repository.ClubMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.PistaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.ReservaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.UsuarioMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.security.JwtUtil;
import com.TeraPadel.AplicacionReservaPadel.service.CorreoReservas;
import com.TeraPadel.AplicacionReservaPadel.service.ConfirmacionReserva;
import com.TeraPadel.AplicacionReservaPadel.service.Disponibilidad;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@AutoConfigureMockMvc
@SpringBootTest(properties = { "app.recuperacion.remitente=soporte@terapadel.test", "spring.mail.host=localhost",
        "app.imagenes.directorio=target/imagenes-test",
        "app.notificaciones.activas=true", "app.notificaciones.arranque-ms=900000",
        "app.reservas.recuperacion-arranque-ms=900000" })
class MejorasIntegracionTest {
    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired ObjectMapper json;
    @Autowired UsuarioMongoRepository usuarios;
    @Autowired ClubMongoRepository clubes;
    @Autowired PistaMongoRepository pistas;
    @Autowired ReservaMongoRepository reservas;
    @Autowired PasswordEncoder encoder;
    @Autowired JwtUtil jwt;
    @Autowired CorreoReservas notificaciones;
    @Autowired ConfirmacionReserva confirmacion;
    @MockitoBean JavaMailSender correo;

    @Test
    void elEnlaceActualizaLaClaveUnaVezEInvalidaLaSesionAnterior() throws Exception {
        Usuario usuario = usuarioDePrueba();
        try {
            String anterior = campo(login(usuario.getEmailUsuario(), "clave-anterior").andExpect(status().isOk()), "token");
            mvc.perform(conToken(get("/api/reservas/usuario/" + usuario.getIdUsuario()), anterior)).andExpect(status().isOk());
            String desconocida = enviar(post("/api/usuarios/recuperar"), Map.of("emailUsuario", UUID.randomUUID() + "@terapadel.test"))
                    .andExpect(status().isAccepted()).andReturn().getResponse().getContentAsString();
            enviar(post("/api/usuarios/recuperar"), Map.of("emailUsuario", usuario.getEmailUsuario()))
                    .andExpect(status().isAccepted()).andExpect(content().json(desconocida))
                    .andExpect(jsonPath("$.message").value("Si hay una cuenta asociada a ese correo, recibirás un enlace."));

            String token = tokenCorreo(1, usuario.getEmailUsuario(), "/restablecer-contrasena");
            var cambio = Map.of("token", token, "contraseñaUsuario", "nueva-clave-segura");
            assertEquals(huella(token), usuarios.findById(usuario.getIdUsuario()).orElseThrow().getRecuperacionHash());
            enviar(post("/api/usuarios/verificar-correo"), Map.of("token", token)).andExpect(status().isBadRequest());
            enviar(post("/api/usuarios/restablecer"), cambio).andExpect(status().isNoContent());
            enviar(post("/api/usuarios/restablecer"), cambio).andExpect(status().isBadRequest());
            assertTrue(encoder.matches("nueva-clave-segura", usuarios.findById(usuario.getIdUsuario()).orElseThrow().getContraseñaUsuario()));

            mvc.perform(get("/api/reservas/usuario/" + usuario.getIdUsuario()).header("Authorization", "Bearer " + anterior))
                    .andExpect(status().isUnauthorized());
            login(usuario.getEmailUsuario(), "clave-anterior").andExpect(status().isUnauthorized());
            String nuevo = campo(login(usuario.getEmailUsuario(), "nueva-clave-segura").andExpect(status().isOk()), "token");
            mvc.perform(conToken(get("/api/reservas/usuario/" + usuario.getIdUsuario()), nuevo)).andExpect(status().isOk());
        } finally {
            usuarios.deleteById(usuario.getIdUsuario());
        }
    }

    @Test
    void elRegistroExigeVerificarYLaRecuperacionMantieneLaCuentaPendiente() throws Exception {
        String email = UUID.randomUUID() + "@terapadel.test";
        String clave = "clave-inicial-segura";
        try {
            enviar(post("/api/usuarios/registro"), Map.of("nombreUsuario", "Ana", "emailUsuario", email,
                    "contraseñaUsuario", clave, "rolUsuario", "ADMIN"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.rolUsuario").value("USER"))
                    .andExpect(jsonPath("$.token").doesNotExist()).andExpect(jsonPath("$.verificacionHash").doesNotExist());
            var usuario = usuarios.findByEmailUsuario(email).orElseThrow();
            assertTrue(usuario.correoPendiente());
            login(email, "clave-incorrecta").andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.message").value("Email o contraseña incorrectos"));
            login(email, clave).andExpect(status().isForbidden()).andExpect(jsonPath("$.token").doesNotExist())
                    .andExpect(jsonPath("$.message").value("Revisa tu correo para activar tu cuenta."));
            mvc.perform(conToken(get("/api/reservas/usuario/" + usuario.getIdUsuario()), jwt.generarToken(email, null)))
                    .andExpect(status().isUnauthorized());

            String verificacion = tokenCorreo(1, email, "/verificar-correo");
            assertEquals(huella(verificacion), usuarios.findByEmailUsuario(email).orElseThrow().getVerificacionHash());
            enviar(post("/api/usuarios/restablecer"), Map.of("token", verificacion, "contraseñaUsuario", "clave-fallida"))
                    .andExpect(status().isBadRequest());
            enviar(post("/api/usuarios/recuperar"), Map.of("emailUsuario", email)).andExpect(status().isAccepted());
            String recuperacion = tokenCorreo(2, email, "/restablecer-contrasena");
            String nuevaClave = "clave-nueva-segura";
            enviar(post("/api/usuarios/restablecer"), Map.of("token", recuperacion, "contraseñaUsuario", nuevaClave))
                    .andExpect(status().isNoContent());
            login(email, nuevaClave).andExpect(status().isForbidden());

            enviar(post("/api/usuarios/verificar-correo"), Map.of("token", verificacion)).andExpect(status().isNoContent());
            enviar(post("/api/usuarios/verificar-correo"), Map.of("token", verificacion)).andExpect(status().isConflict());
            login(email, nuevaClave).andExpect(status().isOk()).andExpect(jsonPath("$.token").isString());
        } finally {
            usuarios.findByEmailUsuario(email).ifPresent(usuarios::delete);
        }
    }

    @Test
    void soloElUltimoEnlaceDeVerificacionEsValidoYSeLimitaElReenvio() throws Exception {
        String email = UUID.randomUUID() + "@terapadel.test";
        try {
            enviar(post("/api/usuarios/registro"), Map.of("nombreUsuario", "Ana", "emailUsuario", email,
                    "contraseñaUsuario", "clave-inicial-segura")).andExpect(status().isOk());
            String anterior = tokenCorreo(1, email, "/verificar-correo");
            var consulta = Query.query(Criteria.where("emailUsuario").is(email));
            mongo.updateFirst(consulta, Update.update("verificacionExpira", Instant.now().minusSeconds(1)), Usuario.class);
            enviar(post("/api/usuarios/verificar-correo"), Map.of("token", anterior)).andExpect(status().isGone());
            enviar(post("/api/usuarios/reenviar-verificacion"), Map.of("emailUsuario", email)).andExpect(status().isAccepted());
            verify(correo, org.mockito.Mockito.after(400).times(1)).send(org.mockito.ArgumentMatchers.any(SimpleMailMessage.class));

            String idLimite = "VERIFICACION:" + Instant.now().truncatedTo(ChronoUnit.HOURS).getEpochSecond() + ":" + huella(email);
            mongo.updateFirst(Query.query(Criteria.where("_id").is(idLimite)),
                    Update.update("ultimo", Instant.now().minusSeconds(61)), LimiteCorreoCuenta.class);
            enviar(post("/api/usuarios/reenviar-verificacion"), Map.of("emailUsuario", email)).andExpect(status().isAccepted());
            String nuevo = tokenCorreo(2, email, "/verificar-correo");
            assertNotEquals(anterior, nuevo);
            enviar(post("/api/usuarios/verificar-correo"), Map.of("token", anterior)).andExpect(status().isBadRequest());
            enviar(post("/api/usuarios/verificar-correo"), Map.of("token", nuevo)).andExpect(status().isNoContent());
        } finally {
            usuarios.findByEmailUsuario(email).ifPresent(usuarios::delete);
        }
    }

    @Test
    void elAdministradorConfiguradoPuedeIniciarSesionSinVerificacion() throws Exception {
        assertEquals(Boolean.TRUE, usuarios.findByEmailUsuario("admin@test.com").orElseThrow().getCorreoVerificado());
        login("admin@test.com", "admin1234").andExpect(status().isOk()).andExpect(jsonPath("$.usuario.rolUsuario").value("ADMIN"));
    }

    @Test
    void elPerfilEsPrivadoYElDniNoSeExponeEnLaSesion() throws Exception {
        String ruta = "/api/usuarios/perfil";
        mvc.perform(get(ruta)).andExpect(status().isUnauthorized());
        mvc.perform(put(ruta)).andExpect(status().isUnauthorized());
        var usuario = usuarioDePrueba();
        try {
            String token = campo(login(usuario.getEmailUsuario(), "clave-anterior").andExpect(status().isOk()), "token");
            mvc.perform(conToken(get(ruta), token)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.dniUsuario").doesNotExist());
            enviar(conToken(put(ruta), token), Map.of("nombreUsuario", "Ana",
                    "dniUsuario", "12345678z", "telefonoUsuario", "600123456", "rolUsuario", "ADMIN"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.dniUsuario").value("12345678Z"))
                    .andExpect(jsonPath("$.telefonoUsuario").value("600123456"));
            mvc.perform(conToken(get(ruta), token)).andExpect(jsonPath("$.dniUsuario").value("12345678Z"));
            mvc.perform(conToken(get("/api/usuarios/sesion"), token)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.dniUsuario").doesNotExist()).andExpect(jsonPath("$.rolUsuario").value("USER"));
            enviar(conToken(put(ruta), token), Map.of("nombreUsuario", "Ana", "dniUsuario", "123"))
                    .andExpect(status().isBadRequest());
        } finally {
            usuarios.delete(usuario);
        }
    }

    @Test
    void lasRutasInternasExigenJwtYElDashboardExigeRolAdmin() throws Exception {
        var rutas = List.of("/api/usuarios/sesion", "/api/clubs/listar", "/api/clubs/club-1",
                "/api/pistas/pista-1", "/api/pistas/club/club-1", "/api/pistas/disponibilidad",
                "/api/partidos-abiertos", "/api/partidos/enlace-prueba", "/api/imagenes/prueba.png",
                "/api/reservas/listar", "/api/admin/dashboard");
        for (String ruta : rutas) {
            mvc.perform(get(ruta)).andExpect(status().isUnauthorized());
        }
        mvc.perform(conToken(get("/api/usuarios/sesion"), "jwt-no-valido")).andExpect(status().isUnauthorized());

        var usuario = usuarioDePrueba();
        try {
            String token = campo(login(usuario.getEmailUsuario(), "clave-anterior").andExpect(status().isOk()), "token");
            mvc.perform(conToken(get("/api/usuarios/sesion"), token)).andExpect(status().isOk())
                    .andExpect(header().string("Cache-Control", "no-store"))
                    .andExpect(jsonPath("$.idUsuario").value(usuario.getIdUsuario()))
                    .andExpect(jsonPath("$.rolUsuario").value("USER"));
            mvc.perform(conToken(get("/api/clubs/listar"), token)).andExpect(status().isOk());
            mvc.perform(conToken(get("/api/admin/dashboard"), token)).andExpect(status().isForbidden());

            String admin = campo(login("admin@test.com", "admin1234").andExpect(status().isOk()), "token");
            mvc.perform(conToken(get("/api/admin/dashboard"), admin)).andExpect(status().isOk());
        } finally {
            usuarios.delete(usuario);
        }
    }

    private String tokenCorreo(int cantidad, String email, String ruta) {
        var mensajes = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(correo, timeout(5000).times(cantidad)).send(mensajes.capture());
        var mensaje = mensajes.getValue();
        assertArrayEquals(new String[]{email}, mensaje.getTo());
        var enlace = java.util.regex.Pattern.compile(java.util.regex.Pattern.quote(ruta) + "#token=([A-Za-z0-9_-]{43})")
                .matcher(mensaje.getText());
        assertTrue(enlace.find());
        return enlace.group(1);
    }

    private static String huella(String texto) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(texto.getBytes(StandardCharsets.UTF_8)));
    }

    private ResultActions login(String email, String clave) throws Exception {
        return enviar(post("/api/usuarios/login"), Map.of("emailUsuario", email, "contraseñaUsuario", clave));
    }

    @Test
    void dashboardFiltraLasReservasPorPeriodo() throws Exception {
        Usuario usuario = usuarioDePrueba();
        try {
            var hoy = LocalDate.now().atTime(12, 0);
            var reciente = new Reserva();
            reciente.setIdUsuario(usuario.getIdUsuario());
            reciente.setIdPista("pista-prueba-" + usuario.getIdUsuario());
            reciente.setInicioReserva(hoy);
            reciente.setFinReserva(hoy.plusMinutes(30));
            reciente.setEstadoReserva("ACTIVA");
            reservas.save(reciente);
            var antigua = new Reserva();
            antigua.setIdUsuario(usuario.getIdUsuario());
            antigua.setIdPista(reciente.getIdPista());
            antigua.setInicioReserva(hoy.minusDays(31));
            antigua.setFinReserva(hoy.minusDays(31).plusMinutes(30));
            antigua.setEstadoReserva("ACTIVA");
            reservas.save(antigua);

            mvc.perform(get("/api/admin/dashboard").param("dias", "30").with(user("admin").roles("ADMIN")))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.demandaPorHora[0].nombre").value("12:00"))
                    .andExpect(jsonPath("$.reservasConfirmadas").value(1));
        } finally {
            reservas.deleteAll(reservas.findByIdUsuario(usuario.getIdUsuario()));
            usuarios.deleteById(usuario.getIdUsuario());
        }
    }

    @Test
    void unBloqueoRechazaReservasYCancelarPermiteVolverAReservar() throws Exception {
        Usuario usuario = usuarioDePrueba();
        String idClub = null;
        String idPista = null;
        String imagen = null;
        try {
            var bytes = new ByteArrayOutputStream();
            ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", bytes);
            var archivo = new MockMultipartFile("archivo", "pista.png", "image/png", bytes.toByteArray());
            imagen = campo(mvc.perform(multipart("/api/imagenes").file(archivo).with(user("admin").roles("ADMIN")))
                    .andExpect(status().isOk()), "ruta");
            mvc.perform(get("/api" + imagen).with(user("admin").roles("ADMIN"))).andExpect(status().isOk()).andExpect(content().bytes(bytes.toByteArray()));
            idClub = campo(enviar(post("/api/clubs/crear").with(user("admin").roles("ADMIN")),
                    Map.of("nombreClub", "Club de pruebas", "direccionClub", "Calle de pruebas", "telefonoClub", "600000000", "imagenClub", imagen))
                    .andExpect(status().isOk()), "idClub");
            enviar(put("/api/clubs/" + idClub).with(user("admin").roles("ADMIN")),
                    Map.of("nombreClub", "Club actualizado", "direccionClub", "Calle de pruebas", "telefonoClub", "600000000", "imagenClub", imagen))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.nombreClub").value("Club actualizado"));

            idPista = campo(enviar(post("/api/pistas/crear").with(user("admin").roles("ADMIN")),
                    Map.of("idClub", idClub, "nombrePista", "Pista inicial", "imagenPista", imagen)).andExpect(status().isOk()), "idPista");
            var fecha = LocalDate.now().plusDays(2);
            enviar(put("/api/pistas/" + idPista).with(user("admin").roles("ADMIN")),
                    Map.of("nombrePista", "Pista actualizada", "imagenPista", imagen,
                            "horarioSemanal", Map.of(String.valueOf(fecha.getDayOfWeek().getValue()), List.of("10:00", "10:30", "11:00")),
                            "bloqueosPorDia", Map.of(fecha.toString(), List.of("10:30"))))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.nombrePista").value("Pista actualizada"));

            String token = jwt.generarToken(usuario.getEmailUsuario(), null);
            var bloqueo = Map.of("idPista", idPista, "idUsuario", usuario.getIdUsuario(),
                    "inicioReserva", fecha + "T10:30:00", "finReserva", fecha + "T11:00:00");
            enviar(conToken(post("/api/reservas/crear"), token), bloqueo).andExpect(status().isConflict());
            var datos = Map.of("idPista", idPista, "idUsuario", usuario.getIdUsuario(),
                    "inicioReserva", fecha + "T10:00:00", "finReserva", fecha + "T10:30:00");
            String idReserva = campo(enviar(conToken(post("/api/reservas/crear"), token), datos).andExpect(status().isOk()), "idReserva");
            String codigo = campo(mvc.perform(conToken(post("/api/reservas/" + idReserva + "/enlace"), token))
                    .andExpect(status().isOk()), "codigo");
            mvc.perform(conToken(get("/api/partidos/" + codigo), token)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.club").value("Club actualizado"))
                    .andExpect(jsonPath("$.pista").value("Pista actualizada"))
                    .andExpect(jsonPath("$.idUsuario").doesNotExist())
                    .andExpect(jsonPath("$.idReserva").doesNotExist());
            mvc.perform(get("/api/admin/clubes-gestionados/" + idClub + "/calendario").param("desde", fecha.toString())
                    .param("dias", "1").with(user("admin").roles("ADMIN")))
                    .andExpect(status().isOk()).andExpect(jsonPath("$[0].dias[0].franjas[0].estado").value("RESERVADA"));
            enviar(put("/api/admin/clubes-gestionados/" + idClub + "/bloqueos").with(user("admin").roles("ADMIN")),
                    Map.of("idPista", idPista, "fecha", fecha.toString(), "hora", "10:00", "bloquear", true))
                    .andExpect(status().isConflict());
            enviar(put("/api/admin/clubes-gestionados/" + idClub + "/bloqueos").with(user("admin").roles("ADMIN")),
                    Map.of("idPista", idPista, "fecha", fecha.toString(), "hora", "11:00", "bloquear", true))
                    .andExpect(status().isNoContent());
            mvc.perform(get("/api/admin/auditoria").with(user("admin").roles("ADMIN")))
                    .andExpect(status().isOk()).andExpect(jsonPath("$[0].accion").value("BLOQUEO_CREADO"))
                    .andExpect(jsonPath("$[0].actor").value("admin"));
            enviar(put("/api/admin/clubes-gestionados/" + idClub + "/bloqueos").with(user("admin").roles("ADMIN")),
                    Map.of("idPista", idPista, "fecha", fecha.toString(), "hora", "11:00", "bloquear", false))
                    .andExpect(status().isNoContent());
            mvc.perform(conToken(get("/api/pistas/disponibilidad").param("fecha", fecha.toString()).param("desde", "10:00").param("bloques", "1"), token))
                    .andExpect(status().isOk()).andExpect(jsonPath("$[0].hora").value("11:00"));
            enviar(conToken(post("/api/lista-espera"), token),
                    Map.of("idPista", idPista, "inicio", fecha + "T10:00:00", "bloques", 1))
                    .andExpect(status().isNoContent());

            var cambio = new java.util.HashMap<String, String>(bloqueo);
            cambio.put("idReserva", idReserva);
            enviar(conToken(put("/api/reservas/actualizar"), token), cambio).andExpect(status().isConflict());
            mvc.perform(conToken(get("/api/reservas/usuario/" + usuario.getIdUsuario()), token))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].inicioReserva").value(fecha + "T10:00:00"));
            cambio.put("inicioReserva", fecha + "T11:00:00");
            cambio.put("finReserva", fecha + "T11:30:00");
            enviar(conToken(put("/api/reservas/actualizar"), token), cambio).andExpect(status().isOk());
            var respuestaEspera = mvc.perform(conToken(get("/api/lista-espera"), token))
                    .andExpect(status().isOk()).andExpect(jsonPath("$[0].disponible").value(true))
                    .andExpect(jsonPath("$[0].notificadaEn").isNotEmpty()).andReturn().getResponse();
            var idAviso = json.readTree(respuestaEspera.getContentAsByteArray()).get(0).get("id").asText();
            notificaciones.procesar();
            var mensajes = ArgumentCaptor.forClass(SimpleMailMessage.class);
            verify(correo, org.mockito.Mockito.atLeast(2)).send(mensajes.capture());
            assertTrue(mensajes.getAllValues().stream().anyMatch(m -> m.getSubject().contains("liberado")));
            assertTrue(mensajes.getAllValues().stream().anyMatch(m -> m.getSubject().contains("confirmada")));
            mvc.perform(conToken(delete("/api/reservas/" + idReserva + "/enlace"), token)).andExpect(status().isNoContent());
            mvc.perform(conToken(get("/api/partidos/" + codigo), token)).andExpect(status().isNotFound());
            mvc.perform(conToken(delete("/api/lista-espera/" + idAviso), token)).andExpect(status().isNoContent());
            mvc.perform(conToken(delete("/api/reservas/eliminar/" + idReserva), token)).andExpect(status().isNoContent());
            mvc.perform(conToken(get("/api/reservas/usuario/" + usuario.getIdUsuario()), token))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].estadoReserva").value("CANCELADA"));
            enviar(conToken(post("/api/reservas/crear"), token), datos).andExpect(status().isOk());
            mvc.perform(conToken(delete("/api/reservas/eliminar/" + idReserva), token)).andExpect(status().isNoContent());
            enviar(conToken(post("/api/reservas/crear"), token), datos).andExpect(status().isConflict());
            mvc.perform(get("/api/admin/dashboard").with(user("admin").roles("ADMIN")))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.reservasCanceladas").isNumber());
            enviar(put("/api/admin/gestores/" + usuario.getIdUsuario()).with(user("admin").roles("ADMIN")), List.of(idClub))
                    .andExpect(status().isNoContent());
            mvc.perform(conToken(get("/api/admin/clubes-gestionados/" + idClub + "/reservas"), token))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.page.totalElements").value(2));
            mvc.perform(conToken(get("/api/admin/clubes-gestionados/otro-club/reservas"), token))
                    .andExpect(status().isForbidden());
            mvc.perform(conToken(get("/api/admin/clubes-gestionados/otro-club/calendario"), token).param("desde", fecha.toString()))
                    .andExpect(status().isForbidden());
            mvc.perform(conToken(get("/api/reservas/listar"), token)).andExpect(status().isForbidden());
            enviar(conToken(put("/api/clubs/otro-club"), token),
                    Map.of("nombreClub", "Club ajeno", "direccionClub", "Calle", "telefonoClub", "600000000", "imagenClub", imagen))
                    .andExpect(status().isForbidden());
        } finally {
            if (idPista != null) {
                reservas.deleteAll(reservas.findByIdPista(idPista));
                pistas.deleteById(idPista);
            }
            if (idClub != null) clubes.deleteById(idClub);
            if (imagen != null) Files.deleteIfExists(Path.of("target/imagenes-test", Path.of(imagen).getFileName().toString()));
            usuarios.deleteById(usuario.getIdUsuario());
        }
    }

    @Test
    void dosJugadoresQueConfirmanLaMismaFranjaSoloCreanUnaReserva() throws Exception {
        try (var datos = new FranjaPrueba()) {
            var respuestas = simultaneas(
                    () -> datos.crear(datos.primero, "10:00", "10:30", null).andReturn(),
                    () -> datos.crear(datos.segundo, "10:00", "10:30", null).andReturn());
            assertEquals(List.of(200, 409), respuestas.stream().map(r -> r.getResponse().getStatus()).sorted().toList());
            var ganadora = respuestas.stream().filter(r -> r.getResponse().getStatus() == 200).findFirst().orElseThrow();
            var perdedora = respuestas.stream().filter(r -> r.getResponse().getStatus() == 409).findFirst().orElseThrow();
            String id = json.readTree(ganadora.getResponse().getContentAsByteArray()).get("idReserva").asText();
            assertTrue(json.readTree(perdedora.getResponse().getContentAsByteArray()).get("message").asText().contains("ya está reservado"));
            var persistidas = reservas.findByIdPista(datos.pista.getIdPista());
            assertEquals(1, persistidas.size());
            assertEquals(id, persistidas.getFirst().getIdReserva());
            assertEquals(List.of("10:00"), datos.ocupadas());
        }
    }

    @Test
    void editarYCancelarEnParaleloNoDejaBloquesHuerfanos() throws Exception {
        try (var datos = new FranjaPrueba()) {
            String id = campo(datos.crear(datos.primero, "10:00", "10:30", null).andExpect(status().isOk()), "idReserva");
            var respuestas = simultaneas(
                    () -> datos.editar(datos.primero, id, "10:30", "11:00").andReturn(),
                    () -> mvc.perform(conToken(delete("/api/reservas/eliminar/" + id), datos.token(datos.primero))).andReturn());
            int edicion = respuestas.get(0).getResponse().getStatus();
            int cancelacion = respuestas.get(1).getResponse().getStatus();
            var reserva = reservas.findById(id).orElseThrow();
            assertTrue(List.of(200, 400, 409).contains(edicion));
            if (cancelacion == 204) {
                assertEquals("CANCELADA", reserva.getEstadoReserva());
                assertTrue(datos.ocupadas().isEmpty());
            } else {
                assertEquals(409, cancelacion);
                assertEquals(200, edicion);
                assertEquals("ACTIVA", reserva.getEstadoReserva());
                assertEquals(List.of("10:30"), datos.ocupadas());
            }
            assertEquals(datos.fecha.atTime(10, edicion == 200 ? 30 : 0), reserva.getInicioReserva());
            assertEquals(1, reservas.findByIdPista(datos.pista.getIdPista()).size());
        }
    }

    @Test
    void unResponsableNoPuedeEditarNiCancelarUnaReservaDeOtroClub() throws Exception {
        try (var datos = new FranjaPrueba()) {
            datos.segundo.setRolUsuario("CLUB_MANAGER");
            datos.segundo.setClubesGestionados(List.of("otro-club"));
            usuarios.save(datos.segundo);
            String id = campo(datos.crear(datos.primero, "10:00", "10:30", null).andExpect(status().isOk()), "idReserva");

            datos.editar(datos.segundo, id, "10:30", "11:00").andExpect(status().isForbidden());
            mvc.perform(conToken(delete("/api/reservas/eliminar/" + id), datos.token(datos.segundo)))
                    .andExpect(status().isForbidden());

            var persistida = reservas.findById(id).orElseThrow();
            assertEquals(datos.primero.getIdUsuario(), persistida.getIdUsuario());
            assertEquals("ACTIVA", persistida.getEstadoReserva());
            assertEquals(datos.fecha.atTime(10, 0), persistida.getInicioReserva());
            assertEquals(datos.fecha.atTime(10, 30), persistida.getFinReserva());
            assertEquals(List.of("10:00"), datos.ocupadas());
        }
    }

    @Test
    void repetirUnaConfirmacionDevuelveLaReservaOriginalInclusoCancelada() throws Exception {
        try (var datos = new FranjaPrueba()) {
            String clave = UUID.randomUUID().toString();
            String id = campo(datos.crear(datos.primero, "10:00", "10:30", clave).andExpect(status().isOk()), "idReserva");
            datos.crear(datos.primero, "10:00", "10:30", clave).andExpect(status().isOk()).andExpect(jsonPath("$.idReserva").value(id));
            datos.crear(datos.primero, "10:30", "11:00", clave).andExpect(status().isConflict())
                    .andExpect(jsonPath("$.message").value("La Idempotency-Key ya se utilizó con otros datos de reserva"));
            assertEquals(List.of("10:00"), datos.ocupadas());
            mvc.perform(conToken(delete("/api/reservas/eliminar/" + id), datos.token(datos.primero)))
                    .andExpect(status().isNoContent());
            datos.crear(datos.primero, "10:00", "10:30", clave).andExpect(status().isOk())
                    .andExpect(jsonPath("$.idReserva").value(id)).andExpect(jsonPath("$.estadoReserva").value("CANCELADA"));
            assertTrue(datos.ocupadas().isEmpty());
            assertEquals(1, datos.confirmaciones(id));
            assertEquals(1, reservas.findByIdPista(datos.pista.getIdPista()).size());
        }
    }

    @Test
    void dosConfirmacionesConLaMismaClaveDevuelvenElMismoId() throws Exception {
        try (var datos = new FranjaPrueba()) {
            String clave = UUID.randomUUID().toString();
            var respuestas = simultaneas(
                    () -> datos.crear(datos.primero, "10:00", "10:30", clave).andExpect(status().isOk()).andReturn(),
                    () -> datos.crear(datos.primero, "10:00", "10:30", clave).andExpect(status().isOk()).andReturn());
            var persistidas = reservas.findByIdPista(datos.pista.getIdPista());
            assertEquals(1, persistidas.size());
            String id = persistidas.getFirst().getIdReserva();
            for (var respuesta : respuestas) {
                assertEquals(id, json.readTree(respuesta.getResponse().getContentAsByteArray()).get("idReserva").asText());
            }
            assertEquals(1, datos.confirmaciones(id));
            assertEquals(List.of("10:00"), datos.ocupadas());
        }
    }

    @Test
    void usuariosDistintosPuedenUsarLaMismaClave() throws Exception {
        try (var datos = new FranjaPrueba()) {
            String clave = UUID.randomUUID().toString();
            String primero = campo(datos.crear(datos.primero, "10:00", "10:30", clave).andExpect(status().isOk()), "idReserva");
            String segundo = campo(datos.crear(datos.segundo, "10:30", "11:00", clave).andExpect(status().isOk()), "idReserva");
            assertNotEquals(primero, segundo);
            assertEquals(datos.primero.getIdUsuario(), reservas.findById(primero).orElseThrow().getIdUsuario());
            assertEquals(datos.segundo.getIdUsuario(), reservas.findById(segundo).orElseThrow().getIdUsuario());
            assertEquals(List.of("10:00", "10:30"), datos.ocupadas());
        }
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void elRecuperadorCompletaUnIntentoInterrumpidoDespuesDeOcuparLaFranja(boolean reservaYaGuardada) {
        try (var datos = new FranjaPrueba()) {
            String idReserva = UUID.randomUUID().toString();
            var solicitud = new IntentoReserva.Solicitud(datos.pista.getIdPista(), datos.primero.getIdUsuario(),
                    datos.fecha.atTime(10, 0), datos.fecha.atTime(10, 30), "ACTIVA");
            var intento = mongo.insert(new IntentoReserva(UUID.randomUUID().toString(), idReserva, datos.primero.getIdUsuario(),
                    solicitud, IntentoReserva.Resultado.PENDIENTE, Instant.now(), null));
            mongo.updateFirst(Query.query(Criteria.where("_id").is(datos.pista.getIdPista())),
                    Update.update("confirmacionesReserva." + idReserva, true)
                            .addToSet("ocupadasPorDia." + datos.fecha, "10:00"), Pista.class);
            if (reservaYaGuardada) {
                var reserva = new Reserva();
                reserva.setIdReserva(idReserva);
                reserva.setIdUsuario(datos.primero.getIdUsuario());
                reserva.setIdPista(solicitud.pista());
                reserva.setInicioReserva(solicitud.inicio());
                reserva.setFinReserva(solicitud.fin());
                reserva.setEstadoReserva("ACTIVA");
                mongo.insert(reserva);
            }

            confirmacion.recuperarPendientes();
            confirmacion.recuperarPendientes();

            var guardado = mongo.findById(intento.id(), IntentoReserva.class);
            assertNotNull(guardado);
            assertEquals(IntentoReserva.Resultado.CONFIRMADA, guardado.resultado());
            assertTrue(guardado.expira().isAfter(Instant.now().plusSeconds(6 * 86400)));
            assertEquals(1, reservas.findByIdPista(datos.pista.getIdPista()).size());
            assertEquals(idReserva, reservas.findByIdPista(datos.pista.getIdPista()).getFirst().getIdReserva());
            assertEquals(List.of("10:00"), datos.ocupadas());
            assertEquals(1, datos.confirmaciones(idReserva));
            assertFalse(pistas.findById(datos.pista.getIdPista()).orElseThrow().getConfirmacionesReserva().containsKey(idReserva));
        }
    }

    @Test
    void elPartidoAbiertoProtegeLasSolicitudesYLaUltimaPlaza() throws Exception {
        var organizador = usuarioDePrueba();
        var ana = usuarioDePrueba();
        var alex = usuarioDePrueba();
        var club = new Club();
        club.setNombreClub("Club de partidos");
        clubes.save(club);
        var pista = new Pista();
        pista.setIdClub(club.getIdClub());
        pista.setNombrePista("Pista de partidos");
        pista.setHorario(List.of("10:00", "11:00"));
        pistas.save(pista);
        String base = "/api/partidos-abiertos";
        String token = jwt.generarToken(organizador.getEmailUsuario(), null);
        String tokenAna = jwt.generarToken(ana.getEmailUsuario(), null);
        String tokenAlex = jwt.generarToken(alex.getEmailUsuario(), null);
        var fecha = LocalDate.now().plusDays(3);
        try {
            var datos = Map.of("idPista", pista.getIdPista(), "idUsuario", organizador.getIdUsuario(),
                    "inicioReserva", fecha + "T10:00:00", "finReserva", fecha + "T10:30:00");
            String id = campo(enviar(conToken(post("/api/reservas/crear"), token), datos).andExpect(status().isOk()), "idReserva");
            String partido = base + "/" + id;
            var publicar = Map.of("publicado", true, "plazas", 1, "nivel", "INTERMEDIO");

            mvc.perform(get(partido + "/gestion")).andExpect(status().isUnauthorized());
            enviar(conToken(put(partido + "/gestion"), tokenAna), publicar).andExpect(status().isNotFound());
            enviar(conToken(put(partido + "/gestion"), token), Map.of("publicado", true, "plazas", 4, "nivel", "INTERMEDIO"))
                    .andExpect(status().isBadRequest());
            enviar(conToken(put(partido + "/gestion"), token), publicar).andExpect(status().isOk());
            mvc.perform(conToken(get(base), tokenAna)).andExpect(status().isOk()).andExpect(jsonPath("$.partidos[0].club").value("Club de partidos"))
                    .andExpect(jsonPath("$.partidos[0].plazasLibres").value(1))
                    .andExpect(jsonPath("$.partidos[0].idUsuario").doesNotExist())
                    .andExpect(jsonPath("$.partidos[0].solicitudes").doesNotExist());
            mvc.perform(put(partido + "/solicitud")).andExpect(status().isUnauthorized());
            mvc.perform(conToken(put(partido + "/solicitud"), token)).andExpect(status().isConflict());
            mvc.perform(conToken(put(partido + "/solicitud"), tokenAna)).andExpect(status().isNoContent());
            mvc.perform(conToken(put(partido + "/solicitud"), tokenAna)).andExpect(status().isNoContent());
            mvc.perform(conToken(put(partido + "/solicitud"), tokenAlex)).andExpect(status().isNoContent());
            var gestion = mvc.perform(conToken(get(partido + "/gestion"), token)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.solicitudes.length()").value(2))
                    .andExpect(jsonPath("$.solicitudes[0].usuario").doesNotExist()).andReturn().getResponse();
            var solicitudes = json.readTree(gestion.getContentAsByteArray()).get("solicitudes");
            String primera = partido + "/solicitudes/" + solicitudes.get(0).get("id").asText();
            String segunda = partido + "/solicitudes/" + solicitudes.get(1).get("id").asText();
            enviar(conToken(put(primera), tokenAlex), Map.of("aceptar", true)).andExpect(status().isNotFound());
            var estados = simultaneas(
                    () -> enviar(conToken(put(primera), token), Map.of("aceptar", true)).andReturn().getResponse().getStatus(),
                    () -> enviar(conToken(put(segunda), token), Map.of("aceptar", true)).andReturn().getResponse().getStatus());
            assertTrue(estados.containsAll(List.of(200, 409)), estados.toString());
            var persistido = reservas.findById(id).orElseThrow().getPartidoAbierto();
            assertEquals(1, persistido.solicitudes().stream()
                    .filter(solicitud -> solicitud.estado() == PartidoAbierto.Estado.ACEPTADA).count());
            assertEquals(0, persistido.libres());
            String aceptado = estados.getFirst() == 200 ? tokenAna : tokenAlex;
            mvc.perform(conToken(get(base + "/mis-solicitudes"), aceptado)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.partidos[0].miSolicitud").value("ACEPTADA"));
            mvc.perform(conToken(get(base), tokenAna)).andExpect(status().isOk()).andExpect(jsonPath("$.partidos").isEmpty());
            mvc.perform(conToken(delete(partido + "/solicitud"), aceptado)).andExpect(status().isNoContent());
            mvc.perform(conToken(get(base), tokenAna)).andExpect(status().isOk()).andExpect(jsonPath("$.partidos[0].plazasLibres").value(1));
            enviar(conToken(put(partido + "/gestion"), token), Map.of("publicado", false, "plazas", 1, "nivel", "INTERMEDIO"))
                    .andExpect(status().isOk());
            mvc.perform(conToken(get(base), tokenAna)).andExpect(status().isOk()).andExpect(jsonPath("$.partidos").isEmpty());
            enviar(conToken(put(partido + "/gestion"), token), publicar).andExpect(status().isOk());

            String codigo = campo(mvc.perform(conToken(post("/api/reservas/" + id + "/enlace"), token))
                    .andExpect(status().isOk()), "codigo");
            var cambio = new java.util.HashMap<>(datos);
            cambio.put("idReserva", id);
            cambio.put("inicioReserva", fecha + "T11:00:00");
            cambio.put("finReserva", fecha + "T11:30:00");
            enviar(conToken(put("/api/reservas/actualizar"), token), cambio).andExpect(status().isOk());
            mvc.perform(conToken(get(base), tokenAna)).andExpect(status().isOk()).andExpect(jsonPath("$.partidos").isEmpty());
            mvc.perform(conToken(get(partido + "/gestion"), token)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.solicitudes").isEmpty());
            mvc.perform(conToken(get("/api/partidos/" + codigo), token)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.inicio").value(fecha + "T11:00:00"));
            enviar(conToken(put(partido + "/gestion"), token), publicar).andExpect(status().isOk());
            mvc.perform(conToken(delete("/api/reservas/eliminar/" + id), token)).andExpect(status().isNoContent());
            mvc.perform(conToken(get(base), tokenAna)).andExpect(status().isOk()).andExpect(jsonPath("$.partidos").isEmpty());
        } finally {
            reservas.deleteAll(reservas.findByIdPista(pista.getIdPista()));
            pistas.delete(pista);
            clubes.delete(club);
            usuarios.deleteAll(List.of(organizador, ana, alex));
        }
    }

    private static <T> List<T> simultaneas(Callable<T> primera, Callable<T> segunda) throws Exception {
        var inicio = new CyclicBarrier(2);
        try (var ejecutor = Executors.newVirtualThreadPerTaskExecutor()) {
            var una = ejecutor.submit(() -> { inicio.await(10, TimeUnit.SECONDS); return primera.call(); });
            var otra = ejecutor.submit(() -> { inicio.await(10, TimeUnit.SECONDS); return segunda.call(); });
            return List.of(una.get(20, TimeUnit.SECONDS), otra.get(20, TimeUnit.SECONDS));
        }
    }

    private final class FranjaPrueba implements AutoCloseable {
        final Usuario primero = usuarioDePrueba();
        final Usuario segundo = usuarioDePrueba();
        final Pista pista = new Pista();
        final LocalDate fecha = Disponibilidad.ahora().toLocalDate().plusDays(2);

        FranjaPrueba() {
            pista.setNombrePista("Pista de concurrencia");
            pista.setIdClub("club-" + UUID.randomUUID());
            pista.setHorario(List.of("10:00", "10:30"));
            pistas.save(pista);
        }

        String token(Usuario usuario) {
            return jwt.generarToken(usuario.getEmailUsuario(), usuario.getVersionCredencial());
        }

        private Map<String, String> cuerpo(Usuario usuario, String inicio, String fin) {
            return Map.of("idPista", pista.getIdPista(), "idUsuario", usuario.getIdUsuario(),
                    "inicioReserva", fecha + "T" + inicio + ":00", "finReserva", fecha + "T" + fin + ":00");
        }

        ResultActions crear(Usuario usuario, String inicio, String fin, String clave) throws Exception {
            var solicitud = conToken(post("/api/reservas/crear"), token(usuario));
            if (clave != null) solicitud.header("Idempotency-Key", clave);
            return enviar(solicitud, cuerpo(usuario, inicio, fin));
        }

        ResultActions editar(Usuario usuario, String id, String inicio, String fin) throws Exception {
            var cambios = new java.util.HashMap<>(cuerpo(usuario, inicio, fin));
            cambios.put("idReserva", id);
            return enviar(conToken(put("/api/reservas/actualizar"), token(usuario)), cambios);
        }

        List<String> ocupadas() {
            var ocupacion = pistas.findById(pista.getIdPista()).orElseThrow().getOcupadasPorDia();
            return ocupacion == null ? List.of() : ocupacion.getOrDefault(fecha.toString(), List.of()).stream().sorted().toList();
        }

        long confirmaciones(String id) {
            return mongo.count(Query.query(Criteria.where("referencia").is(id).and("tipo").is("CONFIRMACION")), NotificacionCorreo.class);
        }

        @Override
        public void close() {
            String id = pista.getIdPista();
            mongo.remove(Query.query(Criteria.where("solicitud.pista").is(id)), IntentoReserva.class);
            mongo.remove(Query.query(Criteria.where("pista").is(id)), NotificacionCorreo.class);
            reservas.deleteAll(reservas.findByIdPista(id));
            pistas.delete(pista);
            usuarios.deleteAll(List.of(primero, segundo));
        }
    }

    private Usuario usuarioDePrueba() {
        var usuario = new Usuario();
        usuario.setEmailUsuario(UUID.randomUUID() + "@terapadel.test");
        usuario.setContraseñaUsuario(encoder.encode("clave-anterior"));
        return usuarios.save(usuario);
    }

    private MockHttpServletRequestBuilder conToken(MockHttpServletRequestBuilder solicitud, String token) {
        return solicitud.header("Authorization", "Bearer " + token);
    }

    private ResultActions enviar(MockHttpServletRequestBuilder solicitud, Object datos) throws Exception {
        return mvc.perform(solicitud.contentType("application/json").content(json.writeValueAsBytes(datos)));
    }

    private String campo(ResultActions resultado, String campo) throws Exception {
        return json.readTree(resultado.andReturn().getResponse().getContentAsByteArray()).path(campo).asText();
    }
}
