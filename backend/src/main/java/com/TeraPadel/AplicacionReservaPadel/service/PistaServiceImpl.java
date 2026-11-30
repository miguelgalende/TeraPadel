package com.TeraPadel.AplicacionReservaPadel.service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Map;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

import com.TeraPadel.AplicacionReservaPadel.exception.RecursoNoEncontradoException;
import com.TeraPadel.AplicacionReservaPadel.model.Pista;
import com.TeraPadel.AplicacionReservaPadel.repository.PistaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.ReservaMongoRepository;

@Service
public class PistaServiceImpl implements PistaService {
    private final PistaMongoRepository pistaRepo;
    private final ReservaMongoRepository reservaRepo;
    private final MongoTemplate mongoTemplate;

    public PistaServiceImpl(PistaMongoRepository pistaRepo, ReservaMongoRepository reservaRepo, MongoTemplate mongoTemplate) {
        this.pistaRepo = pistaRepo;
        this.reservaRepo = reservaRepo;
        this.mongoTemplate = mongoTemplate;
    }

    @Override
    public List<Pista> listarPorClub(String idClub) {
        return pistaRepo.findByIdClub(idClub);
    }

    @Override
    public Pista crear(Pista pista) {
        validarConfiguracion(pista);
        pista.setIdPista(null);
        if (pista.getHorario() == null || pista.getHorario().isEmpty()) {
            pista.setHorario(generarHorario());
        }

        pista.setOcupadasPorDia(new HashMap<>());

        return pistaRepo.save(pista);
    }

    @Override
    public Pista actualizar(String id, Pista datos) {
        validarConfiguracion(datos);
        Update cambios = new Update()
                .set("nombrePista", datos.getNombrePista())
                .set("imagenPista", datos.getImagenPista())
                .set("horarioSemanal", datos.getHorarioSemanal())
                .set("bloqueosPorDia", datos.getBloqueosPorDia());
        Pista actualizada = mongoTemplate.findAndModify(Query.query(Criteria.where("_id").is(id)),
                cambios, FindAndModifyOptions.options().returnNew(true), Pista.class);
        if (actualizada == null) throw new RecursoNoEncontradoException("Pista no encontrada");
        return actualizada;
    }

    private void validarConfiguracion(Pista datos) {
        if (datos.getNombrePista() == null || datos.getNombrePista().isBlank()
                || datos.getImagenPista() == null || datos.getImagenPista().isBlank()) {
            throw new IllegalArgumentException("Indica el nombre y la imagen de la pista");
        }
        if (datos.getHorarioSemanal() != null) {
            for (var entrada : datos.getHorarioSemanal().entrySet()) {
                if (!entrada.getKey().matches("[1-7]")) throw new IllegalArgumentException("Día de la semana no válido");
                validarHoras(entrada.getValue());
            }
        }
        if (datos.getBloqueosPorDia() != null) {
            for (Map.Entry<String, List<String>> entrada : datos.getBloqueosPorDia().entrySet()) {
                try {
                    if (!entrada.getKey().matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) throw new IllegalArgumentException("Fecha de bloqueo no válida");
                    LocalDate.parse(entrada.getKey());
                } catch (DateTimeParseException error) {
                    throw new IllegalArgumentException("Fecha de bloqueo no válida");
                }
                validarHoras(entrada.getValue());
            }
        }
    }

    private void validarHoras(List<String> horas) {
        if (horas == null || horas.stream().anyMatch(hora -> hora == null || !hora.matches("(?:[01][0-9]|2[0-3]):(?:00|30)"))) {
            throw new IllegalArgumentException("Utiliza horas en bloques de media hora, por ejemplo 09:30");
        }
    }

    private List<String> generarHorario() {
        List<String> horas = new ArrayList<>();
        int inicio = 9 * 60;
        int fin = 22 * 60;

        for (int m = inicio; m < fin; m += 30) {
            int h = m / 60;
            int min = m % 60;
            horas.add(String.format("%02d:%02d", h, min));
        }

        return horas;
    }

    @Override
    public void eliminar(String id) {
        if (!pistaRepo.existsById(id)) {
            throw new RecursoNoEncontradoException("Pista no encontrada");
        }
        if (!reservaRepo.findByIdPista(id).isEmpty()) {
            throw new IllegalStateException("No se puede eliminar la pista porque tiene reservas asociadas");
        }
        pistaRepo.deleteById(id);
    }

    @Override
    public Pista obtenerPorId(String id) {
        return pistaRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pista no encontrada"));
    }
}
