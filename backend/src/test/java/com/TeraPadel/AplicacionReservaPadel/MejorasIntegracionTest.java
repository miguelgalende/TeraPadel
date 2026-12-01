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
import com.TeraPadel.AplicacionReservaPadel.repository.ClubMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.PistaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.ReservaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.UsuarioMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.security.JwtUtil;
import com.TeraPadel.AplicacionReservaPadel.service.CorreoReservas;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@AutoConfigureMockMvc
@SpringBootTest(properties = { "app.recuperacion.remitente=soporte@terapadel.test", "app.imagenes.directorio=target/imagenes-test",
        "app.notificaciones.activas=true", "app.notificaciones.arranque-ms=900000" })
class MejorasIntegracionTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UsuarioMongoRepository usuarios;
    @Autowired ClubMongoRepository clubes;
    @Autowired PistaMongoRepository pistas;
    @Autowired ReservaMongoRepository reservas;
    @Autowired PasswordEncoder encoder;
    @Autowired JwtUtil jwt;
    @Autowired CorreoReservas notificaciones;
    @MockitoBean JavaMailSender correo;

    @Test
    void elEnlaceActualizaLaClaveUnaVezEInvalidaLaSesionAnterior() throws Exception {
        Usuario usuario = usuarioDePrueba();
        try {
            String anterior = jwt.generarToken(usuario.getEmailUsuario(), null);
            enviar(post("/api/usuarios/recuperar"), Map.of("emailUsuario", usuario.getEmailUsuario()))
                    .andExpect(status().isAccepted());

            var mensaje = ArgumentCaptor.forClass(SimpleMailMessage.class);
            verify(correo, timeout(5000)).send(mensaje.capture());
            String token = mensaje.getValue().getText().split("#token=")[1].substring(0, 43);
            var cambio = Map.of("token", token, "contraseñaUsuario", "nueva-clave-segura");
            enviar(post("/api/usuarios/restablecer"), cambio).andExpect(status().isNoContent());
            enviar(post("/api/usuarios/restablecer"), cambio).andExpect(status().isBadRequest());
            assertTrue(encoder.matches("nueva-clave-segura", usuarios.findById(usuario.getIdUsuario()).orElseThrow().getContraseñaUsuario()));

            mvc.perform(get("/api/reservas/usuario/" + usuario.getIdUsuario()).header("Authorization", "Bearer " + anterior))
                    .andExpect(status().isUnauthorized());
        } finally {
            usuarios.deleteById(usuario.getIdUsuario());
        }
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
            mvc.perform(get("/api" + imagen)).andExpect(status().isOk()).andExpect(content().bytes(bytes.toByteArray()));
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
            mvc.perform(get("/api/partidos/" + codigo)).andExpect(status().isOk())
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
            mvc.perform(get("/api/pistas/disponibilidad").param("fecha", fecha.toString()).param("desde", "10:00").param("bloques", "1"))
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
            mvc.perform(get("/api/partidos/" + codigo)).andExpect(status().isNotFound());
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
            mvc.perform(get(base)).andExpect(status().isOk()).andExpect(jsonPath("$.partidos[0].club").value("Club de partidos"))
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
            try (var ejecutor = Executors.newVirtualThreadPerTaskExecutor()) {
                var salida = new CountDownLatch(1);
                var una = ejecutor.submit(() -> {
                    salida.await();
                    return enviar(conToken(put(primera), token), Map.of("aceptar", true)).andReturn().getResponse().getStatus();
                });
                var otra = ejecutor.submit(() -> {
                    salida.await();
                    return enviar(conToken(put(segunda), token), Map.of("aceptar", true)).andReturn().getResponse().getStatus();
                });
                salida.countDown();
                var estados = List.of(una.get(10, TimeUnit.SECONDS), otra.get(10, TimeUnit.SECONDS));
                assertTrue(estados.containsAll(List.of(200, 409)), estados.toString());
                String aceptado = estados.getFirst() == 200 ? tokenAna : tokenAlex;
                mvc.perform(conToken(get(base + "/mis-solicitudes"), aceptado)).andExpect(status().isOk())
                        .andExpect(jsonPath("$.partidos[0].miSolicitud").value("ACEPTADA"));
                mvc.perform(get(base)).andExpect(status().isOk()).andExpect(jsonPath("$.partidos").isEmpty());
                mvc.perform(conToken(delete(partido + "/solicitud"), aceptado)).andExpect(status().isNoContent());
            }
            mvc.perform(get(base)).andExpect(status().isOk()).andExpect(jsonPath("$.partidos[0].plazasLibres").value(1));
            enviar(conToken(put(partido + "/gestion"), token), Map.of("publicado", false, "plazas", 1, "nivel", "INTERMEDIO"))
                    .andExpect(status().isOk());
            mvc.perform(get(base)).andExpect(status().isOk()).andExpect(jsonPath("$.partidos").isEmpty());
            enviar(conToken(put(partido + "/gestion"), token), publicar).andExpect(status().isOk());

            String codigo = campo(mvc.perform(conToken(post("/api/reservas/" + id + "/enlace"), token))
                    .andExpect(status().isOk()), "codigo");
            var cambio = new java.util.HashMap<>(datos);
            cambio.put("idReserva", id);
            cambio.put("inicioReserva", fecha + "T11:00:00");
            cambio.put("finReserva", fecha + "T11:30:00");
            enviar(conToken(put("/api/reservas/actualizar"), token), cambio).andExpect(status().isOk());
            mvc.perform(get(base)).andExpect(status().isOk()).andExpect(jsonPath("$.partidos").isEmpty());
            mvc.perform(conToken(get(partido + "/gestion"), token)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.solicitudes").isEmpty());
            mvc.perform(get("/api/partidos/" + codigo)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.inicio").value(fecha + "T11:00:00"));
            enviar(conToken(put(partido + "/gestion"), token), publicar).andExpect(status().isOk());
            mvc.perform(conToken(delete("/api/reservas/eliminar/" + id), token)).andExpect(status().isNoContent());
            mvc.perform(get(base)).andExpect(status().isOk()).andExpect(jsonPath("$.partidos").isEmpty());
        } finally {
            reservas.deleteAll(reservas.findByIdPista(pista.getIdPista()));
            pistas.delete(pista);
            clubes.delete(club);
            usuarios.deleteAll(List.of(organizador, ana, alex));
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
