package com.TeraPadel.AplicacionReservaPadel.controller;

import com.TeraPadel.AplicacionReservaPadel.exception.RecursoNoEncontradoException;
import com.TeraPadel.AplicacionReservaPadel.exception.ReservaConflictoException;
import com.TeraPadel.AplicacionReservaPadel.model.*;
import com.TeraPadel.AplicacionReservaPadel.repository.PistaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.service.Auditoria;
import com.TeraPadel.AplicacionReservaPadel.service.AvisosDeFranja;
import com.TeraPadel.AplicacionReservaPadel.service.Disponibilidad;
import com.TeraPadel.AplicacionReservaPadel.service.PermisosClub;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.*;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
public class CalendarioClubController {
    private final PistaMongoRepository pistas;
    private final PermisosClub permisos;
    private final MongoTemplate mongo;

    public CalendarioClubController(PistaMongoRepository pistas, PermisosClub permisos, MongoTemplate mongo) {
        this.pistas = pistas;
        this.permisos = permisos;
        this.mongo = mongo;
    }

    public record Franja(String hora, String estado, String reserva, LocalDateTime inicio, LocalDateTime fin) {}
    public record Dia(LocalDate fecha, List<Franja> franjas) {}
    public record CalendarioPista(String id, String nombre, List<Dia> dias) {}
    public record Bloqueo(String idPista, LocalDate fecha, String hora, boolean bloquear) {}

    @GetMapping("/clubes-gestionados/{id}/calendario")
    public List<CalendarioPista> calendario(@PathVariable("id") String id,
            @RequestParam("desde") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(name = "dias", defaultValue = "7") int dias) {
        permisos.verificarClub(id);
        if (dias < 1 || dias > 7 || desde.getYear() < 1900 || desde.getYear() > 2200) {
            throw new IllegalArgumentException("El calendario permite consultar entre uno y siete días.");
        }
        var lista = pistas.findByIdClub(id);
        if (lista.isEmpty()) return List.of();
        var consulta = Query.query(Criteria.where("idPista").in(lista.stream().map(Pista::getIdPista).toList())
                .and("inicioReserva").gte(desde.atStartOfDay()).lt(desde.plusDays(dias).atStartOfDay())
                .and("estadoReserva").ne("CANCELADA"));
        Map<String, List<Reserva>> porPista = mongo.find(consulta, Reserva.class).stream()
                .collect(Collectors.groupingBy(Reserva::getIdPista));
        return lista.stream().map(pista -> new CalendarioPista(pista.getIdPista(), pista.getNombrePista(),
                IntStream.range(0, dias).mapToObj(offset -> dia(pista, desde.plusDays(offset), porPista.getOrDefault(pista.getIdPista(), List.of()))).toList())).toList();
    }

    private Dia dia(Pista pista, LocalDate fecha, List<Reserva> reservas) {
        String clave = fecha.toString();
        var libres = Disponibilidad.horario(pista, fecha);
        var ocupadas = pista.getOcupadasPorDia() == null ? List.<String>of() : pista.getOcupadasPorDia().getOrDefault(clave, List.of());
        var bloqueadas = pista.getBloqueosPorDia() == null ? List.<String>of() : pista.getBloqueosPorDia().getOrDefault(clave, List.of());
        var horas = new TreeSet<String>();
        if (libres != null) horas.addAll(libres);
        horas.addAll(ocupadas);
        horas.addAll(bloqueadas);

        return new Dia(fecha, horas.stream().filter(CalendarioClubController::horaValida).map(hora -> {
            var inicio = fecha.atTime(LocalTime.parse(hora));
            var reserva = reservas.stream().filter(r -> r.getFinReserva() != null
                    && r.getInicioReserva().isBefore(inicio.plusMinutes(30)) && r.getFinReserva().isAfter(inicio))
                    .findFirst().orElse(null);
            if (reserva != null) return new Franja(hora, "RESERVADA", reserva.getIdReserva(), reserva.getInicioReserva(), reserva.getFinReserva());
            String estado = ocupadas.contains(hora) ? "RESERVADA" : bloqueadas.contains(hora) ? "BLOQUEADA" : "LIBRE";
            return new Franja(hora, estado, null, inicio, inicio.plusMinutes(30));
        }).toList());
    }

    @PutMapping("/clubes-gestionados/{id}/bloqueos")
    public ResponseEntity<Void> bloquear(@PathVariable("id") String id, @RequestBody Bloqueo peticion) {
        permisos.verificarClub(id);
        if (peticion.idPista() == null || peticion.fecha() == null || !horaValida(peticion.hora())
                || !peticion.fecha().atTime(LocalTime.parse(peticion.hora())).isAfter(Disponibilidad.ahora())) {
            throw new IllegalArgumentException("Selecciona una franja futura de 30 minutos.");
        }
        var pista = pistas.findById(peticion.idPista()).filter(p -> id.equals(p.getIdClub()))
                .orElseThrow(() -> new RecursoNoEncontradoException("Pista no encontrada."));
        var fecha = peticion.fecha().toString();
        var hora = peticion.hora();
        var horario = Disponibilidad.horario(pista, peticion.fecha());
        if (peticion.bloquear() && (horario == null || !horario.contains(hora))) {
            throw new IllegalArgumentException("La franja está fuera del horario de la pista.");
        }
        if (pista.getBloqueosPorDia() == null) {
            if (!peticion.bloquear()) return ResponseEntity.noContent().build();
            mongo.updateFirst(Query.query(Criteria.where("_id").is(pista.getIdPista()).and("idClub").is(id).and("bloqueosPorDia").is(null)),
                    Update.update("bloqueosPorDia", Map.of()), Pista.class);
        }
        var criterios = Criteria.where("_id").is(pista.getIdPista()).and("idClub").is(id);
        if (peticion.bloquear()) {
            criterios.and("ocupadasPorDia." + fecha).ne(hora)
                    .and("horario").is(pista.getHorario()).and("horarioSemanal").is(pista.getHorarioSemanal());
        }
        String campo = "bloqueosPorDia." + fecha;
        var cambio = peticion.bloquear() ? new Update().addToSet(campo, hora) : new Update().pull(campo, hora);
        var resultado = mongo.updateFirst(Query.query(criterios), cambio, Pista.class);
        if (resultado.getMatchedCount() == 0) throw new ReservaConflictoException("El horario cambió o ya está reservado. Actualiza el calendario.");
        if (resultado.getModifiedCount() > 0) Auditoria.registrar(mongo, peticion.bloquear() ? "BLOQUEO_CREADO" : "BLOQUEO_RETIRADO",
                id, pista.getIdPista(), pista.getNombrePista() + " · " + fecha + " " + hora);
        if (!peticion.bloquear() && resultado.getModifiedCount() > 0) {
            AvisosDeFranja.actualizar(mongo, pistas.findById(pista.getIdPista()).orElse(null), peticion.fecha());
        }
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/auditoria")
    public List<AccionAdministrativa> historial() {
        return mongo.find(new Query().with(Sort.by(Sort.Direction.DESC, "fecha", "_id")).limit(100), AccionAdministrativa.class);
    }

    private static boolean horaValida(String hora) {
        return hora != null && hora.matches("(?:[01][0-9]|2[0-3]):(?:00|30)");
    }
}
