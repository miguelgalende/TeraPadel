package com.TeraPadel.AplicacionReservaPadel.service;

import java.util.List;
import java.util.Objects;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import com.TeraPadel.AplicacionReservaPadel.model.Usuario;
import com.TeraPadel.AplicacionReservaPadel.repository.UsuarioMongoRepository;

@Service
public class UserDetailsServiceImpl implements UserDetailsService {

    private final UsuarioMongoRepository repo;

    public UserDetailsServiceImpl(UsuarioMongoRepository repo) {
        this.repo = repo;
    }

    @Override
    public UserDetails loadUserByUsername(String username) {
        return detalles(obtener(username));
    }

    public UserDetails cargarParaToken(String username, String version) {
        Usuario usuario = obtener(username);
        if (!Objects.equals(usuario.getVersionCredencial(), version)) {
            throw new UsernameNotFoundException("Sesión caducada");
        }
        return detalles(usuario);
    }

    private Usuario obtener(String username) {
        return repo.findByEmailUsuario(username)
                .filter(usuario -> !usuario.correoPendiente())
                .orElseThrow(() -> new UsernameNotFoundException("Usuario no encontrado"));
    }

    private UserDetails detalles(Usuario usuario) {
        String rol = usuario.getRolUsuario() == null ? "USER" : usuario.getRolUsuario();

        return new org.springframework.security.core.userdetails.User(
                usuario.getEmailUsuario(),
                usuario.getContraseñaUsuario(),
                List.of(new SimpleGrantedAuthority("ROLE_" + rol)));
    }
}
