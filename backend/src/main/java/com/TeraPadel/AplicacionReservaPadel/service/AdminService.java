package com.TeraPadel.AplicacionReservaPadel.service;

import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.Map;
import java.util.stream.Collectors;
import com.TeraPadel.AplicacionReservaPadel.dto.DashboardDto.Demanda;

import com.TeraPadel.AplicacionReservaPadel.dto.DashboardDto;
import com.TeraPadel.AplicacionReservaPadel.repository.ClubMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.PistaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.ReservaMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.repository.UsuarioMongoRepository;

@Service
public class AdminService {

    private final UsuarioMongoRepository usuarioRepository;
    private final ClubMongoRepository clubRepository;
    private final PistaMongoRepository pistaRepository;
    private final ReservaMongoRepository reservaRepository;

    public AdminService(
            UsuarioMongoRepository usuarioRepository,
            ClubMongoRepository clubRepository,
            PistaMongoRepository pistaRepository,
            ReservaMongoRepository reservaRepository) {

        this.usuarioRepository = usuarioRepository;
        this.clubRepository = clubRepository;
        this.pistaRepository = pistaRepository;
        this.reservaRepository = reservaRepository;
    }

    public DashboardDto obtenerDashboard(Integer dias) {

        DashboardDto dto = new DashboardDto();

        dto.setUsuarios(usuarioRepository.count());

        dto.setClubes(clubRepository.count());

        dto.setPistas(pistaRepository.count());

        dto.setReservas(reservaRepository.count());
        dto.setReservasCanceladas(reservaRepository.countByEstadoReserva("CANCELADA"));
        dto.setReservasConfirmadas(dto.getReservas() - dto.getReservasCanceladas()
                - reservaRepository.countByEstadoReserva("CANCELANDO"));
        if (dias != null) {
            if (dias < 1 || dias > 90) throw new IllegalArgumentException("El periodo debe estar entre 1 y 90 días");
            var hasta = LocalDate.now().plusDays(1).atStartOfDay();
            var reservas = reservaRepository.findByInicioReservaGreaterThanEqualAndInicioReservaLessThan(hasta.minusDays(dias), hasta);
            var canceladas = reservas.stream().filter(r -> "CANCELADA".equals(r.getEstadoReserva())).count();
            var activas = reservas.stream().filter(r -> !"CANCELADA".equals(r.getEstadoReserva())
                    && !"CANCELANDO".equals(r.getEstadoReserva())).toList();
            dto.setReservas(reservas.size());
            dto.setReservasCanceladas(canceladas);
            dto.setReservasConfirmadas(activas.size());
            var porPista = activas.stream().collect(Collectors.groupingBy(r -> r.getIdPista(), Collectors.counting()));
            var nombres = new java.util.HashMap<String, String>();
            pistaRepository.findAllById(porPista.keySet()).forEach(p -> nombres.put(p.getIdPista(), p.getNombrePista()));
            dto.setDemandaPorPista(porPista.entrySet().stream()
                    .map(e -> new Demanda(nombres.getOrDefault(e.getKey(), "Pista " + e.getKey()), e.getValue()))
                    .sorted(Comparator.comparingLong(Demanda::reservas).reversed().thenComparing(Demanda::nombre)).limit(5).toList());
            var porHora = activas.stream().collect(Collectors.groupingBy(
                    r -> r.getInicioReserva().format(DateTimeFormatter.ofPattern("HH:mm")), Collectors.counting()));
            dto.setDemandaPorHora(porHora.entrySet().stream()
                    .sorted(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
                    .limit(5).map(e -> new Demanda(e.getKey(), e.getValue())).toList());
        }

        return dto;

    }

}
