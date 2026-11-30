package com.TeraPadel.AplicacionReservaPadel.repository;

import com.TeraPadel.AplicacionReservaPadel.model.Reserva;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface ReservaMongoRepository extends MongoRepository<Reserva, String> {

    List<Reserva> findByInicioReserva(LocalDateTime inicioReserva);

    List<Reserva> findByIdUsuario(String idUsuario);

    Page<Reserva> findByIdUsuario(String idUsuario, Pageable pageable);

    List<Reserva> findByIdPista(String idPista);
    Page<Reserva> findByIdPistaIn(List<String> pistas, Pageable pageable);

    long countByEstadoReserva(String estadoReserva);

    @Query("{ 'inicioReserva': { '$gte': ?0, '$lt': ?1 } }")
    List<Reserva> buscarPorPeriodo(LocalDateTime desde, LocalDateTime hasta);

}
