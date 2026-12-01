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
import com.TeraPadel.AplicacionReservaPadel.service.EnlacesCuenta;
import com.TeraPadel.AplicacionReservaPadel.service.PoliticaContrasena;

import jakarta.validation.Valid;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {
    private final UsuarioMongoRepository usuarioMongoRepository;
    private final JwtUtil jwtUtil;
    private final PasswordEncoder passwordEncoder;
    private final EnlacesCuenta enlaces;
    private final String hashComprobacion;

    public UsuarioController(UsuarioMongoRepository usuarioMongoRepository, JwtUtil jwtUtil,
            PasswordEncoder passwordEncoder, EnlacesCuenta enlaces) {
        this.usuarioMongoRepository = usuarioMongoRepository;
        this.jwtUtil = jwtUtil;
        this.passwordEncoder = passwordEncoder;
        this.enlaces = enlaces;
        this.hashComprobacion = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @PostMapping("/registro")
    public ResponseEntity<UsuarioDto> registrarUsuario(@Valid @RequestBody RegistroRequest peticion) {

        if (usuarioMongoRepository.findByEmailUsuario(peticion.getEmailUsuario()).isPresent()) {
            throw new EmailDuplicadoException("El correo ya está registrado");
        }
        PoliticaContrasena.validarLongitudBcrypt(peticion.getContraseñaUsuario());
        enlaces.comprobarCorreoParaRegistro();

        Usuario nuevo = new Usuario();
        nuevo.setNombreUsuario(peticion.getNombreUsuario());
        nuevo.setApellidosUsuario(peticion.getApellidosUsuario());
        nuevo.setTelefonoUsuario(peticion.getTelefonoUsuario());
        nuevo.setEmailUsuario(peticion.getEmailUsuario());
        nuevo.setContraseñaUsuario(passwordEncoder.encode(peticion.getContraseñaUsuario()));
        // El rol nunca se acepta desde el cliente: todo registro público es USER.
        nuevo.setRolUsuario("USER");
        nuevo.setCorreoVerificado(false);

        Usuario guardado;
        try {
            guardado = usuarioMongoRepository.insert(nuevo);
        } catch (DuplicateKeyException error) {
            throw new EmailDuplicadoException("El correo ya está registrado");
        }
        enlaces.enviarAlRegistrar(guardado);
        return ResponseEntity.ok(aDto(guardado));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest loginRequest) {

        Usuario usuario = usuarioMongoRepository.findByEmailUsuario(loginRequest.getEmailUsuario())
                .orElse(null);

        String clave = loginRequest.getContraseñaUsuario();
        String hash = usuario == null ? hashComprobacion : usuario.getContraseñaUsuario();
        if (PoliticaContrasena.superaLimiteBcrypt(clave) || !passwordEncoder.matches(clave, hash) || usuario == null) {
            throw new CredencialesInvalidasException("Email o contraseña incorrectos");
        }
        if (usuario.correoPendiente()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Revisa tu correo para activar tu cuenta.");
        }

        String token = jwtUtil.generarToken(usuario.getEmailUsuario(), usuario.getVersionCredencial());

        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new LoginResponse(token, aDto(usuario)));
    }

    // Solo ADMIN (restringido en SecurityConfig).
    @GetMapping("/listar")
    public ResponseEntity<List<UsuarioDto>> listarUsuarios() {
        List<UsuarioDto> usuarios = usuarioMongoRepository.findAll().stream()
                .map(this::aDto)
                .collect(Collectors.toList());
        return ResponseEntity.ok(usuarios);
    }

    @GetMapping("/sesion")
    public ResponseEntity<UsuarioDto> consultarSesion(Principal principal) {
        Usuario usuario = usuarioMongoRepository.findByEmailUsuario(principal.getName())
                .filter(cuenta -> !cuenta.correoPendiente())
                .orElseThrow(() -> new CredencialesInvalidasException("Tu sesión ha caducado."));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(aDto(usuario));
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
