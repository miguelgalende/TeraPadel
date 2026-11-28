package com.TeraPadel.AplicacionReservaPadel.config;

import com.TeraPadel.AplicacionReservaPadel.model.Usuario;
import com.TeraPadel.AplicacionReservaPadel.repository.UsuarioMongoRepository;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.security.SecureRandom;
import java.util.Base64;

@Configuration
public class AdminInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminInitializer.class);

    private final UsuarioMongoRepository usuarioRepo;
    private final PasswordEncoder passwordEncoder;

    @Value("${admin.default-email}")
    private String adminEmail;

    @Value("${admin.default-password:}")
    private String adminPassword;

    public AdminInitializer(UsuarioMongoRepository usuarioRepo, PasswordEncoder passwordEncoder) {
        this.usuarioRepo = usuarioRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        if (usuarioRepo.findByEmailUsuario(adminEmail).isPresent()) {
            return;
        }

        String password = adminPassword;
        boolean generada = false;
        if (password == null || password.isBlank()) {
            password = generarContraseña();
            generada = true;
        }

        Usuario admin = new Usuario();
        admin.setNombreUsuario("Admin");
        admin.setEmailUsuario(adminEmail);
        admin.setContraseñaUsuario(passwordEncoder.encode(password));
        admin.setRolUsuario("ADMIN");
        usuarioRepo.save(admin);

        if (generada) {
            log.warn("Administrador creado: {} con contraseña generada: {} (solo se muestra esta vez)",
                    adminEmail, password);
        } else {
            log.info("Administrador creado: {}", adminEmail);
        }
    }

    private String generarContraseña() {
        byte[] bytes = new byte[18];
        new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
