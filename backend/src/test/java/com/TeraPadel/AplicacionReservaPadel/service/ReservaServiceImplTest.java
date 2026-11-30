package com.TeraPadel.AplicacionReservaPadel.service;

import com.TeraPadel.AplicacionReservaPadel.dto.PeticionCreacionReserva;
import com.TeraPadel.AplicacionReservaPadel.dto.ReservaDto;
import com.TeraPadel.AplicacionReservaPadel.exception.RecursoNoEncontradoException;
import com.TeraPadel.AplicacionReservaPadel.exception.ReservaConflictoException;
import com.TeraPadel.AplicacionReservaPadel.model.Pista;
import com.TeraPadel.AplicacionReservaPadel.model.Reserva;
import com.TeraPadel.AplicacionReservaPadel.model.Usuario;
import com.TeraPadel.AplicacionReservaPadel.repository.PistaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.ReservaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.UsuarioMongoRepository;
import com.mongodb.client.result.UpdateResult;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.UpdateDefinition;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReservaServiceImplTest {

    private static final String EMAIL = "user1@test.com";

    @Mock
    private UsuarioMongoRepository usuarioMongoRepository;

    @Mock
    private ReservaMongoRepository reservaMongoRepository;

    @Mock
    private PistaMongoRepository pistaMongoRepository;

    @Mock
    private MongoTemplate mongoTemplate;

    @InjectMocks
    private ReservaServiceImpl reservaService;

    private Usuario usuario;
    private Pista pista;
    private Reserva reserva;
    private PeticionCreacionReserva peticion;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.getContext()
                .setAuthentication(new UsernamePasswordAuthenticationToken(EMAIL, null, List.of()));

        LocalDateTime inicio = LocalDateTime.now().plusDays(2).withHour(10).withMinute(0).withSecond(0).withNano(0);
        LocalDateTime fin = inicio.plusHours(1);

        usuario = new Usuario();
        usuario.setIdUsuario("user1");
        usuario.setEmailUsuario(EMAIL);
        usuario.setRolUsuario("USER");

        pista = new Pista();
        pista.setIdPista("pista1");

        reserva = new Reserva();
        reserva.setIdReserva("reserva1");
        reserva.setIdUsuario("user1");
        reserva.setIdPista("pista1");
        reserva.setInicioReserva(inicio);
        reserva.setFinReserva(fin);
        reserva.setEstadoReserva("ACTIVA");

        peticion = new PeticionCreacionReserva();
        peticion.setIdUsuario("user1");
        peticion.setIdPista("pista1");
        peticion.setInicioReserva(inicio);
        peticion.setFinReserva(fin);
    }

    @AfterEach
    void limpiarContexto() {
        SecurityContextHolder.clearContext();
    }

    private void autenticadoComoUsuario() {
        when(usuarioMongoRepository.findByEmailUsuario(EMAIL)).thenReturn(Optional.of(usuario));
    }

    private void simularReclamoDeBloques(Pista resultado) {
        when(mongoTemplate.findAndModify(any(Query.class), any(UpdateDefinition.class),
                any(FindAndModifyOptions.class), eq(Pista.class))).thenReturn(resultado);
    }

    @Test
    void grabar_correcto() {
        autenticadoComoUsuario();
        when(pistaMongoRepository.findById("pista1")).thenReturn(Optional.of(pista));
        simularReclamoDeBloques(pista);
        when(reservaMongoRepository.save(any(Reserva.class))).thenReturn(reserva);

        ReservaDto result = reservaService.grabar(peticion);

        assertEquals("reserva1", result.getIdReserva());
        verify(reservaMongoRepository).save(any(Reserva.class));
    }

    @Test
    void grabar_pistaNoEncontrada() {
        autenticadoComoUsuario();
        when(pistaMongoRepository.findById("pista1")).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class, () -> reservaService.grabar(peticion));
        verify(reservaMongoRepository, never()).save(any());
    }

    @Test
    void grabar_horarioOcupado_lanzaConflicto() {
        autenticadoComoUsuario();
        when(pistaMongoRepository.findById("pista1")).thenReturn(Optional.of(pista));
        simularReclamoDeBloques(null); // findAndModify devuelve null si el hueco ya está ocupado

        assertThrows(ReservaConflictoException.class, () -> reservaService.grabar(peticion));
        verify(reservaMongoRepository, never()).save(any());
    }

    @Test
    void grabar_finAnteriorAInicio_lanzaIllegalArgument() {
        autenticadoComoUsuario();
        when(pistaMongoRepository.findById("pista1")).thenReturn(Optional.of(pista));
        peticion.setFinReserva(peticion.getInicioReserva().minusHours(1));

        assertThrows(IllegalArgumentException.class, () -> reservaService.grabar(peticion));
    }

    @Test
    void listarPorUsuario_propietario_ok() {
        autenticadoComoUsuario();
        Pageable pageable = PageRequest.of(0, 20);
        when(reservaMongoRepository.findByIdUsuario("user1", pageable))
                .thenReturn(new PageImpl<>(List.of(reserva)));

        Page<ReservaDto> result = reservaService.listarPorUsuario("user1", pageable);

        assertEquals(1, result.getTotalElements());
        assertEquals("user1", result.getContent().get(0).getIdUsuario());
    }

    @Test
    void listarPorUsuario_deOtroUsuario_accesoDenegado() {
        autenticadoComoUsuario();

        assertThrows(AccessDeniedException.class,
                () -> reservaService.listarPorUsuario("otroUsuario", PageRequest.of(0, 20)));
    }

    @Test
    void listarPorUsuario_admin_puedeVerReservasAjenas() {
        usuario.setRolUsuario("ADMIN");
        autenticadoComoUsuario();
        Pageable pageable = PageRequest.of(0, 20);
        when(reservaMongoRepository.findByIdUsuario("otroUsuario", pageable))
                .thenReturn(new PageImpl<>(List.of(reserva)));

        assertEquals(1, reservaService.listarPorUsuario("otroUsuario", pageable).getTotalElements());
    }

    @Test
    void listar_devuelvePagina() {
        Pageable pageable = PageRequest.of(0, 20);
        when(reservaMongoRepository.findAll(pageable)).thenReturn(new PageImpl<>(List.of(reserva)));

        assertEquals(1, reservaService.listar(pageable).getTotalElements());
    }

    @Test
    void eliminar_correcto_liberaBloques() {
        autenticadoComoUsuario();
        when(reservaMongoRepository.findById("reserva1")).thenReturn(Optional.of(reserva));
        when(mongoTemplate.updateFirst(any(Query.class), any(UpdateDefinition.class), eq(Reserva.class)))
                .thenReturn(UpdateResult.acknowledged(1, 1L, null));

        reservaService.eliminar("reserva1");

        verify(mongoTemplate).updateFirst(any(Query.class), any(UpdateDefinition.class), eq(Pista.class));
        verify(mongoTemplate, times(2)).updateFirst(any(Query.class), any(UpdateDefinition.class), eq(Reserva.class));
        verify(reservaMongoRepository, never()).deleteById(anyString());
    }

    @Test
    void eliminar_canceladaNoLiberaPorSegundaVez() {
        autenticadoComoUsuario();
        reserva.setEstadoReserva("CANCELADA");
        when(reservaMongoRepository.findById("reserva1")).thenReturn(Optional.of(reserva));

        reservaService.eliminar("reserva1");

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void grabar_rechazaBloqueoAdministrativo() {
        autenticadoComoUsuario();
        pista.setBloqueosPorDia(Map.of(peticion.getInicioReserva().toLocalDate().toString(), List.of("10:00")));
        when(pistaMongoRepository.findById("pista1")).thenReturn(Optional.of(pista));

        assertThrows(ReservaConflictoException.class, () -> reservaService.grabar(peticion));
        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void eliminar_reservaNoEncontrada() {
        autenticadoComoUsuario();
        when(reservaMongoRepository.findById("reserva1")).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class, () -> reservaService.eliminar("reserva1"));
    }

    @Test
    void eliminar_reservaDeOtroUsuario_accesoDenegado() {
        autenticadoComoUsuario();
        reserva.setIdUsuario("otroUsuario");
        when(reservaMongoRepository.findById("reserva1")).thenReturn(Optional.of(reserva));

        assertThrows(AccessDeniedException.class, () -> reservaService.eliminar("reserva1"));
        verify(reservaMongoRepository, never()).deleteById(anyString());
    }

    @Test
    void eliminar_reservaPasada_lanzaIllegalState() {
        autenticadoComoUsuario();
        reserva.setInicioReserva(LocalDateTime.now().minusDays(2));
        reserva.setFinReserva(LocalDateTime.now().minusDays(2).plusHours(1));
        when(reservaMongoRepository.findById("reserva1")).thenReturn(Optional.of(reserva));

        assertThrows(IllegalStateException.class, () -> reservaService.eliminar("reserva1"));
    }
}
