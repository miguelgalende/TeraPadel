package com.TeraPadel.AplicacionReservaPadel.controller;

import com.TeraPadel.AplicacionReservaPadel.dto.LoginRequest;
import com.TeraPadel.AplicacionReservaPadel.dto.LoginResponse;
import com.TeraPadel.AplicacionReservaPadel.dto.RegistroRequest;
import com.TeraPadel.AplicacionReservaPadel.dto.UsuarioDto;
import com.TeraPadel.AplicacionReservaPadel.exception.CredencialesInvalidasException;
import com.TeraPadel.AplicacionReservaPadel.exception.EmailDuplicadoException;
import com.TeraPadel.AplicacionReservaPadel.model.Usuario;
import com.TeraPadel.AplicacionReservaPadel.repository.UsuarioMongoRepository;
import com.TeraPadel.AplicacionReservaPadel.security.JwtUtil;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {
    private final UsuarioMongoRepository usuarioMongoRepository;
    private final JwtUtil jwtUtil;
    private final PasswordEncoder passwordEncoder;

    public UsuarioController(UsuarioMongoRepository usuarioMongoRepository, JwtUtil jwtUtil,
            PasswordEncoder passwordEncoder) {
        this.usuarioMongoRepository = usuarioMongoRepository;
        this.jwtUtil = jwtUtil;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping("/registro")
    public ResponseEntity<UsuarioDto> registrarUsuario(@Valid @RequestBody RegistroRequest peticion) {

        if (usuarioMongoRepository.findByEmailUsuario(peticion.getEmailUsuario()).isPresent()) {
            throw new EmailDuplicadoException("El correo ya está registrado");
        }

        Usuario nuevo = new Usuario();
        nuevo.setNombreUsuario(peticion.getNombreUsuario());
        nuevo.setApellidosUsuario(peticion.getApellidosUsuario());
        nuevo.setTelefonoUsuario(peticion.getTelefonoUsuario());
        nuevo.setEmailUsuario(peticion.getEmailUsuario());
        nuevo.setContraseñaUsuario(passwordEncoder.encode(peticion.getContraseñaUsuario()));
        // El rol nunca se acepta desde el cliente: todo registro público es USER.
        nuevo.setRolUsuario("USER");

        return ResponseEntity.ok(aDto(usuarioMongoRepository.save(nuevo)));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest loginRequest) {

        Usuario usuario = usuarioMongoRepository.findByEmailUsuario(loginRequest.getEmailUsuario())
                .orElse(null);

        // Mismo error para "no existe" y "contraseña incorrecta": evita enumerar
        // usuarios.
        if (usuario == null
                || !passwordEncoder.matches(loginRequest.getContraseñaUsuario(), usuario.getContraseñaUsuario())) {
            throw new CredencialesInvalidasException("Email o contraseña incorrectos");
        }

        String token = jwtUtil.generarToken(usuario.getEmailUsuario(), usuario.getVersionCredencial());

        return ResponseEntity.ok(new LoginResponse(token, aDto(usuario)));
    }

    // Solo ADMIN (restringido en SecurityConfig).
    @GetMapping("/listar")
    public ResponseEntity<List<UsuarioDto>> listarUsuarios() {
        List<UsuarioDto> usuarios = usuarioMongoRepository.findAll().stream()
                .map(this::aDto)
                .collect(Collectors.toList());
        return ResponseEntity.ok(usuarios);
    }

    private UsuarioDto aDto(Usuario usuario) {
        return new UsuarioDto(
                usuario.getIdUsuario(),
                usuario.getNombreUsuario(),
                usuario.getApellidosUsuario(),
                usuario.getTelefonoUsuario(),
                usuario.getEmailUsuario(),
                usuario.getRolUsuario(),
                usuario.getClubesGestionados() == null ? List.of() : usuario.getClubesGestionados());
    }
}
