package com.TeraPadel.AplicacionReservaPadel.controller;

import com.TeraPadel.AplicacionReservaPadel.dto.ClubDto;
import com.TeraPadel.AplicacionReservaPadel.dto.ReservaDto;
import com.TeraPadel.AplicacionReservaPadel.model.Usuario;
import com.TeraPadel.AplicacionReservaPadel.repository.*;
import com.TeraPadel.AplicacionReservaPadel.service.ClubService;
import com.TeraPadel.AplicacionReservaPadel.service.PermisosClub;
import java.util.List;
import java.util.Objects;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
public class GestionClubController {
    private final PermisosClub permisos;
    private final ClubService clubes;
    private final ClubMongoRepository clubRepo;
    private final PistaMongoRepository pistas;
    private final ReservaMongoRepository reservas;
    private final UsuarioMongoRepository usuarios;
    private final MongoTemplate mongo;

    public GestionClubController(PermisosClub permisos, ClubService clubes, ClubMongoRepository clubRepo,
            PistaMongoRepository pistas, ReservaMongoRepository reservas, UsuarioMongoRepository usuarios, MongoTemplate mongo) {
        this.permisos = permisos;
        this.clubes = clubes;
        this.clubRepo = clubRepo;
        this.pistas = pistas;
        this.reservas = reservas;
        this.usuarios = usuarios;
        this.mongo = mongo;
    }

    @GetMapping("/clubes-gestionados")
    public List<ClubDto> gestionados() {
        return permisos.clubesActuales().stream().filter(clubRepo::existsById).map(clubes::obtenerPorId).toList();
    }

    @GetMapping("/clubes-gestionados/{id}/reservas")
    public Page<ReservaDto> reservas(@PathVariable("id") String id, @PageableDefault(size = 20, sort = "inicioReserva") Pageable pagina) {
        permisos.verificarClub(id);
        var ids = pistas.findByIdClub(id).stream().map(p -> p.getIdPista()).toList();
        var resultados = reservas.findByIdPistaIn(ids, pagina);
        var nombres = new java.util.HashMap<String, String>();
        usuarios.findAllById(resultados.getContent().stream().map(r -> r.getIdUsuario()).filter(Objects::nonNull).distinct().toList())
                .forEach(u -> nombres.put(u.getIdUsuario(), ((u.getNombreUsuario() == null ? "" : u.getNombreUsuario())
                        + " " + (u.getApellidosUsuario() == null ? "" : u.getApellidosUsuario())).trim()));
        return resultados.map(reserva -> {
            var dto = new ReservaDto();
            dto.setIdReserva(reserva.getIdReserva());
            dto.setIdUsuario(reserva.getIdUsuario());
            dto.setIdPista(reserva.getIdPista());
            dto.setInicioReserva(reserva.getInicioReserva());
            dto.setFinReserva(reserva.getFinReserva());
            dto.setEstadoReserva(reserva.getEstadoReserva());
            dto.setNombreUsuario(nombres.get(reserva.getIdUsuario()));
            return dto;
        });
    }

    @PutMapping("/gestores/{id}")
    public ResponseEntity<Void> asignar(@PathVariable("id") String id, @RequestBody List<String> clubesAsignados) {
        if (clubesAsignados == null || clubesAsignados.stream().anyMatch(c -> c == null || !clubRepo.existsById(c))) {
            throw new IllegalArgumentException("Selecciona clubes existentes.");
        }
        var ids = clubesAsignados.stream().distinct().toList();
        var consulta = Query.query(Criteria.where("_id").is(id).and("rolUsuario").ne("ADMIN"));
        var cambio = new Update().set("clubesGestionados", ids).set("rolUsuario", ids.isEmpty() ? "USER" : "CLUB_MANAGER");
        if (mongo.updateFirst(consulta, cambio, Usuario.class).getMatchedCount() == 0) {
            throw new IllegalArgumentException("Solo se pueden asignar clubes a usuarios que no sean administradores.");
        }
        return ResponseEntity.noContent().build();
    }
}
