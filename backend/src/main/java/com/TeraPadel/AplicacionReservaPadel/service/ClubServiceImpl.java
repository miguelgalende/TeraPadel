package com.TeraPadel.AplicacionReservaPadel.service;

import com.TeraPadel.AplicacionReservaPadel.dto.ClubDto;
import com.TeraPadel.AplicacionReservaPadel.exception.RecursoNoEncontradoException;
import com.TeraPadel.AplicacionReservaPadel.model.Club;
import com.TeraPadel.AplicacionReservaPadel.repository.ClubMongoRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

@Service
public class ClubServiceImpl implements ClubService {

    private final ClubMongoRepository clubRepo;

    public ClubServiceImpl(ClubMongoRepository clubRepo) {
        this.clubRepo = clubRepo;
    }

    @Override
    public Page<ClubDto> listar(Pageable pageable) {
        return clubRepo.findAll(pageable).map(this::toDto);
    }

    @Override
    public ClubDto obtenerPorId(String id) {
        Club club = clubRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Club no encontrado"));
        return toDto(club);
    }

    @Override
    public ClubDto crear(ClubDto clubDto) {
        Club club = toEntity(clubDto);
        Club guardado = clubRepo.save(club);
        return toDto(guardado);
    }

    @Override
    public ClubDto actualizar(String id, ClubDto datos) {
        Club club = clubRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Club no encontrado"));
        club.setNombreClub(datos.getNombreClub());
        club.setDireccionClub(datos.getDireccionClub());
        club.setTelefonoClub(datos.getTelefonoClub());
        club.setImagenClub(datos.getImagenClub());
        if (datos.getEmailContacto() != null) club.setEmailContacto(datos.getEmailContacto());
        return toDto(clubRepo.save(club));
    }

    @Override
    public void eliminar(String id) {
        if (!clubRepo.existsById(id)) {
            throw new RecursoNoEncontradoException("Club no encontrado");
        }
        clubRepo.deleteById(id);
    }

    private ClubDto toDto(Club club) {
        ClubDto dto = new ClubDto();
        dto.setIdClub(club.getIdClub());
        dto.setNombreClub(club.getNombreClub());
        dto.setDireccionClub(club.getDireccionClub());
        dto.setTelefonoClub(club.getTelefonoClub());
        dto.setImagenClub(club.getImagenClub());
        dto.setEmailContacto(club.getEmailContacto());
        return dto;
    }

    private Club toEntity(ClubDto dto) {
        Club club = new Club();
        club.setNombreClub(dto.getNombreClub());
        club.setDireccionClub(dto.getDireccionClub());
        club.setTelefonoClub(dto.getTelefonoClub());
        club.setImagenClub(dto.getImagenClub());
        club.setEmailContacto(dto.getEmailContacto());
        return club;
    }
}
