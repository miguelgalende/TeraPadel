package com.TeraPadel.AplicacionReservaPadel.service;

import com.TeraPadel.AplicacionReservaPadel.dto.*;
import com.TeraPadel.AplicacionReservaPadel.exception.RecursoNoEncontradoException;
import com.TeraPadel.AplicacionReservaPadel.exception.ReservaConflictoException;
import com.TeraPadel.AplicacionReservaPadel.model.*;
import com.TeraPadel.AplicacionReservaPadel.repository.*;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.Duration;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

@Service("servicioReservas")
public class ReservaServiceImpl implements ReservaService {
        private static final String CANCELADA = "CANCELADA";
        private static final String CANCELANDO = "CANCELANDO";

        private final UsuarioMongoRepository usuarioMongoRepository;
        private final ReservaMongoRepository reservaMongoRepository;
        private final PistaMongoRepository pistaMongoRepository;
        private final MongoTemplate mongoTemplate;
        private final ConfirmacionReserva confirmacion;

        public ReservaServiceImpl(
                        UsuarioMongoRepository usuarioMongoRepository,
                        ReservaMongoRepository reservaMongoRepository,
                        PistaMongoRepository pistaMongoRepository,
                        MongoTemplate mongoTemplate,
                        ConfirmacionReserva confirmacion) {
                this.usuarioMongoRepository = usuarioMongoRepository;
                this.reservaMongoRepository = reservaMongoRepository;
                this.pistaMongoRepository = pistaMongoRepository;
                this.mongoTemplate = mongoTemplate;
                this.confirmacion = confirmacion;
        }

        @Override
        public ReservaDto grabar(PeticionCreacionReserva data, String clave) {
                var actual = obtenerUsuarioAutenticado();
                validarRangoHorario(data.getInicioReserva(), data.getFinReserva());
                var solicitud = new IntentoReserva.Solicitud(data.getIdPista(), data.getIdUsuario(),
                                data.getInicioReserva(), data.getFinReserva(), estadoActivo(data.getEstadoReserva()));
                return convert(confirmacion.confirmar(actual.getIdUsuario(), clave, solicitud));
        }

        @Override
        public ReservaDto grabar(final PeticionCreacionReserva data) {

                Usuario actual = obtenerUsuarioAutenticado();

                Pista pista = pistaMongoRepository.findById(data.getIdPista())
                                .orElseThrow(() -> new RecursoNoEncontradoException("Pista no encontrada"));

                LocalDateTime inicioDT = data.getInicioReserva();
                LocalDateTime finDT = data.getFinReserva();
                validarRangoHorario(inicioDT, finDT);
                String estado = estadoActivo(data.getEstadoReserva());

                String fecha = inicioDT.toLocalDate().toString();
                List<String> bloques = generarBloques(inicioDT, finDT);

                if (!reclamarBloques(pista, inicioDT, bloques)) {
                        throw new ReservaConflictoException(
                                        "Alguno de los horarios seleccionados ya está reservado ese día");
                }

                Reserva reserva = new Reserva();
                reserva.setIdUsuario(actual.getIdUsuario());
                reserva.setIdPista(data.getIdPista());
                reserva.setInicioReserva(inicioDT);
                reserva.setFinReserva(finDT);
                reserva.setEstadoReserva(estado);

                Reserva guardada;
                try {
                        guardada = reservaMongoRepository.save(reserva);
                } catch (RuntimeException ex) {
                        liberarBloques(data.getIdPista(), fecha, bloques);
                        throw ex;
                }
                CorreoReservas.reserva(mongoTemplate, guardada);
                return convert(guardada);
        }

        @Override
        public ReservaDto actualizar(PeticionActualizacionReserva data) {

                Usuario actual = obtenerUsuarioAutenticado();

                Reserva reserva = reservaMongoRepository.findById(data.getIdReserva())
                                .orElseThrow(() -> new RecursoNoEncontradoException("Reserva no encontrada"));

                verificarPropietarioOAdmin(actual, reserva.getIdUsuario());
                if (CANCELADA.equals(reserva.getEstadoReserva()) || CANCELANDO.equals(reserva.getEstadoReserva())) {
                        throw new IllegalStateException("No se puede modificar una reserva cancelada");
                }
                if (!reserva.getInicioReserva().isAfter(Disponibilidad.ahora())) {
                        throw new IllegalStateException("Solo se pueden cambiar reservas que todavía no han empezado");
                }
                String nuevoEstado = data.getEstadoReserva() == null ? reserva.getEstadoReserva()
                                : estadoActivo(data.getEstadoReserva());

                Pista pista = pistaMongoRepository.findById(data.getIdPista())
                                .orElseThrow(() -> new RecursoNoEncontradoException("Pista no encontrada"));

                LocalDateTime nuevoInicio = data.getInicioReserva();
                LocalDateTime nuevoFin = data.getFinReserva();
                validarRangoHorario(nuevoInicio, nuevoFin);
                if (!nuevoInicio.isAfter(Disponibilidad.ahora())) {
                        throw new IllegalArgumentException("Elige un horario futuro");
                }

                String fechaAntigua = reserva.getInicioReserva().toLocalDate().toString();
                List<String> bloquesAntiguos = generarBloques(reserva.getInicioReserva(), reserva.getFinReserva());
                String idPistaAntigua = reserva.getIdPista();

                String fechaNueva = nuevoInicio.toLocalDate().toString();
                List<String> bloquesNuevos = generarBloques(nuevoInicio, nuevoFin);
                String idPistaNueva = data.getIdPista();

                boolean mismaPistaYFecha = idPistaAntigua.equals(idPistaNueva) && fechaAntigua.equals(fechaNueva);
                var aReclamar = mismaPistaYFecha ? bloquesNuevos.stream().filter(b -> !bloquesAntiguos.contains(b)).toList() : bloquesNuevos;
                var aLiberar = mismaPistaYFecha ? bloquesAntiguos.stream().filter(b -> !bloquesNuevos.contains(b)).toList() : bloquesAntiguos;
                if (!Disponibilidad.programada(pista, nuevoInicio.toLocalDate(), bloquesNuevos)
                                || (!aReclamar.isEmpty() && !reclamarBloques(pista, nuevoInicio, aReclamar))) {
                        throw new ReservaConflictoException("Alguno de los nuevos horarios ya está reservado ese día");
                }

                Reserva actualizada;
                try {
                        var cambio = Update.update("idPista", idPistaNueva).set("inicioReserva", nuevoInicio)
                                        .set("finReserva", nuevoFin).set("estadoReserva", nuevoEstado);
                        if (!idPistaAntigua.equals(idPistaNueva) || !reserva.getInicioReserva().equals(nuevoInicio)
                                        || !reserva.getFinReserva().equals(nuevoFin)) {
                                cambio.unset("partidoAbierto");
                        }
                        actualizada = mongoTemplate.findAndModify(reservaVigente(reserva), cambio,
                                        FindAndModifyOptions.options().returnNew(true), Reserva.class);
                        if (actualizada == null) {
                                throw new ReservaConflictoException("La reserva cambió. Vuelve a cargarla.");
                        }
                } catch (RuntimeException ex) {
                        if (!aReclamar.isEmpty()) liberarBloques(idPistaNueva, fechaNueva, aReclamar);
                        throw ex;
                }
                if (!aLiberar.isEmpty()) {
                        liberarBloques(idPistaAntigua, fechaAntigua, aLiberar);
                        notificarEspera(idPistaAntigua, fechaAntigua);
                }
                CorreoReservas.reserva(mongoTemplate, actualizada);
                return convert(actualizada);
        }

        @Override
        public Page<ReservaDto> listar(Pageable pageable) {
                return reservaMongoRepository.findAll(pageable).map(this::convert);
        }

        @Override
        public Page<ReservaDto> listarPorUsuario(String idUsuario, Pageable pageable) {
                Usuario actual = obtenerUsuarioAutenticado();
                verificarPropietarioOAdmin(actual, idUsuario);

                return reservaMongoRepository.findByIdUsuario(idUsuario, pageable).map(this::convert);
        }

        @Override
        public void eliminar(String id) {
                Usuario actual = obtenerUsuarioAutenticado();

                Reserva reserva = reservaMongoRepository.findById(id)
                                .orElseThrow(() -> new RecursoNoEncontradoException("Reserva no encontrada"));

                boolean responsable = "CLUB_MANAGER".equals(actual.getRolUsuario()) && actual.getClubesGestionados() != null
                                && pistaMongoRepository.findById(reserva.getIdPista())
                                        .map(p -> actual.getClubesGestionados().contains(p.getIdClub())).orElse(false);
                if (!responsable) verificarPropietarioOAdmin(actual, reserva.getIdUsuario());
                if (CANCELADA.equals(reserva.getEstadoReserva())) return;

                if (!CANCELANDO.equals(reserva.getEstadoReserva())) {
                        if (reserva.getFinReserva().isBefore(Disponibilidad.ahora())) {
                                throw new IllegalStateException("No se pueden cancelar reservas pasadas");
                        }
                        if (mongoTemplate.updateFirst(reservaVigente(reserva), Update.update("estadoReserva", CANCELANDO), Reserva.class)
                                        .getModifiedCount() == 0) {
                                throw new ReservaConflictoException("La reserva cambió. Actualízala y vuelve a intentarlo");
                        }
                }

                // La marca y la liberación se escriben juntas en la pista. Un reintento no quita
                // bloques que otra reserva haya ocupado después de la primera liberación.
                String fecha = reserva.getInicioReserva().toLocalDate().toString();
                List<String> bloques = generarBloques(reserva.getInicioReserva(), reserva.getFinReserva());
                Query porLiberar = Query.query(Criteria.where("_id").is(reserva.getIdPista())
                                .and("cancelacionesAplicadas").ne(id));
                Update liberar = new Update().pullAll("ocupadasPorDia." + fecha, bloques.toArray())
                                .addToSet("cancelacionesAplicadas", id);
                mongoTemplate.updateFirst(porLiberar, liberar, Pista.class);
                Query pendiente = Query.query(Criteria.where("_id").is(id).and("estadoReserva").is(CANCELANDO));
                mongoTemplate.updateFirst(pendiente, Update.update("estadoReserva", CANCELADA), Reserva.class);
                if (responsable || "ADMIN".equals(actual.getRolUsuario())) {
                        var pista = pistaMongoRepository.findById(reserva.getIdPista()).orElse(null);
                        Auditoria.registrar(mongoTemplate, "RESERVA_CANCELADA", pista == null ? null : pista.getIdClub(),
                                        reserva.getIdPista(), "Reserva " + id + " · " + reserva.getInicioReserva());
                }
                notificarEspera(reserva.getIdPista(), fecha);
        }

        private void notificarEspera(String idPista, String fecha) {
                try {
                        AvisosDeFranja.actualizar(mongoTemplate, pistaMongoRepository.findById(idPista).orElse(null),
                                        java.time.LocalDate.parse(fecha));
                } catch (RuntimeException fallo) {
                        org.slf4j.LoggerFactory.getLogger(ReservaServiceImpl.class).warn("No se pudo consultar la pista para los avisos", fallo);
                }
        }

        private String estadoActivo(String estado) {
                if (CANCELADA.equals(estado) || CANCELANDO.equals(estado)) {
                        throw new IllegalArgumentException("Utiliza la acción de cancelar la reserva");
                }
                return estado != null ? estado : "ACTIVA";
        }

        private boolean reclamarBloques(Pista pista, LocalDateTime inicio, List<String> bloques) {
                String fecha = inicio.toLocalDate().toString();
                var semanal = pista.getHorarioSemanal();
                var bloqueos = pista.getBloqueosPorDia();
                if (!Disponibilidad.programada(pista, inicio.toLocalDate(), bloques)) {
                        return false;
                }
                return reclamarBloques(Criteria.where("_id").is(pista.getIdPista())
                                .and("horario").is(pista.getHorario()).and("horarioSemanal").is(semanal).and("bloqueosPorDia").is(bloqueos),
                        fecha, bloques);
        }

        private boolean reclamarBloques(Criteria criterio, String fecha, List<String> bloques) {
                Query query = new Query(criterio.and("ocupadasPorDia." + fecha).nin(bloques));

                Update update = new Update();
                update.addToSet("ocupadasPorDia." + fecha).each(bloques.toArray());

                Pista resultado = mongoTemplate.findAndModify(
                                query, update, FindAndModifyOptions.options().returnNew(true), Pista.class);

                return resultado != null;
        }

        private void liberarBloques(String idPista, String fecha, List<String> bloques) {
                Query query = new Query(Criteria.where("_id").is(idPista));
                Update update = new Update().pullAll("ocupadasPorDia." + fecha, bloques.toArray());
                mongoTemplate.updateFirst(query, update, Pista.class);
        }

        private Usuario obtenerUsuarioAutenticado() {
                String email = SecurityContextHolder.getContext().getAuthentication().getName();
                return usuarioMongoRepository.findByEmailUsuario(email)
                                .orElseThrow(() -> new RecursoNoEncontradoException("Usuario no encontrado"));
        }

        private void verificarPropietarioOAdmin(Usuario actual, String idUsuarioReserva) {
                boolean esPropietario = actual.getIdUsuario().equals(idUsuarioReserva);
                boolean esAdmin = "ADMIN".equals(actual.getRolUsuario());
                if (!esPropietario && !esAdmin) {
                        throw new AccessDeniedException("No puedes gestionar reservas de otro usuario");
                }
        }

        private Query reservaVigente(Reserva reserva) {
                return Query.query(Criteria.where("_id").is(reserva.getIdReserva())
                                .and("estadoReserva").is(reserva.getEstadoReserva())
                                .and("idPista").is(reserva.getIdPista())
                                .and("inicioReserva").is(reserva.getInicioReserva())
                                .and("finReserva").is(reserva.getFinReserva()));
        }

        private void validarRangoHorario(LocalDateTime inicio, LocalDateTime fin) {
                if (inicio == null || fin == null || !fin.isAfter(inicio)) {
                        throw new IllegalArgumentException("La hora de fin debe ser posterior a la hora de inicio");
                }
                if (fin.isAfter(inicio.toLocalDate().plusDays(1).atStartOfDay())
                                || inicio.getMinute() % 30 != 0 || fin.getMinute() % 30 != 0
                                || inicio.getSecond() != 0 || fin.getSecond() != 0
                                || inicio.getNano() != 0 || fin.getNano() != 0
                                || Duration.between(inicio, fin).toMinutes() > 90) {
                        throw new IllegalArgumentException("Reserva entre uno y tres bloques de 30 minutos en el mismo día");
                }
        }

        private List<String> generarBloques(LocalDateTime inicioDT, LocalDateTime finDT) {
                List<String> bloques = new ArrayList<>();

                LocalDateTime actual = inicioDT;

                while (!actual.isAfter(finDT.minusMinutes(1))) {
                        String hora = actual.toLocalTime()
                                        .format(DateTimeFormatter.ofPattern("HH:mm"));
                        bloques.add(hora);

                        actual = actual.plusMinutes(30);
                }

                return bloques;
        }

        private ReservaDto convert(Reserva reserva) {
                ReservaDto dto = new ReservaDto();
                dto.setIdReserva(reserva.getIdReserva());
                dto.setIdUsuario(reserva.getIdUsuario());
                dto.setIdPista(reserva.getIdPista());
                dto.setInicioReserva(reserva.getInicioReserva());
                dto.setFinReserva(reserva.getFinReserva());
                dto.setEstadoReserva(reserva.getEstadoReserva());
                return dto;
        }
}
