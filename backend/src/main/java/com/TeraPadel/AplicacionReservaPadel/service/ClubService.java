package com.TeraPadel.AplicacionReservaPadel.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import com.TeraPadel.AplicacionReservaPadel.dto.ClubDto;

public interface ClubService {
    ClubDto actualizar(String id, ClubDto datos);

    Page<ClubDto> listar(Pageable pageable);

    ClubDto crear(ClubDto clubDto);

    void eliminar(String id);

    ClubDto obtenerPorId(String id);
}
