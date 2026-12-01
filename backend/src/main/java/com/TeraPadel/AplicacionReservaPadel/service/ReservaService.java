package com.TeraPadel.AplicacionReservaPadel.service;

import com.TeraPadel.AplicacionReservaPadel.dto.*;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface ReservaService {

    ReservaDto grabar(PeticionCreacionReserva data);

    ReservaDto grabar(PeticionCreacionReserva data, String clave);

    ReservaDto actualizar(PeticionActualizacionReserva data);

    Page<ReservaDto> listar(Pageable pageable);

    Page<ReservaDto> listarPorUsuario(String idUsuario, Pageable pageable);

    void eliminar(String id);

}
