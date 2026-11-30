package com.TeraPadel.AplicacionReservaPadel.service;

import com.TeraPadel.AplicacionReservaPadel.exception.RecursoNoEncontradoException;
import com.TeraPadel.AplicacionReservaPadel.model.Usuario;
import com.TeraPadel.AplicacionReservaPadel.repository.*;
import java.util.List;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class PermisosClub {
    private final UsuarioMongoRepository usuarios;
    private final PistaMongoRepository pistas;

    public PermisosClub(UsuarioMongoRepository usuarios, PistaMongoRepository pistas) {
        this.usuarios = usuarios;
        this.pistas = pistas;
    }

    public List<String> clubesActuales() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null) return List.of();
        return usuarios.findByEmailUsuario(auth.getName()).map(Usuario::getClubesGestionados).orElse(List.of());
    }

    private boolean gestor() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getAuthorities().stream().anyMatch(a -> "ROLE_CLUB_MANAGER".equals(a.getAuthority()));
    }

    public void verificarClub(String idClub) {
        if (gestor() && (idClub == null || !clubesActuales().contains(idClub))) {
            throw new AccessDeniedException("Este club no está asignado a tu cuenta");
        }
    }

    public void verificarPista(String idPista) {
        if (gestor()) verificarClub(pistas.findById(idPista)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pista no encontrada")).getIdClub());
    }
}
