package com.TeraPadel.AplicacionReservaPadel.config;

import com.TeraPadel.AplicacionReservaPadel.model.Usuario;
import com.TeraPadel.AplicacionReservaPadel.repository.UsuarioMongoRepository;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
@Profile("!demo-local & !demo-public")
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

        if (adminPassword == null || adminPassword.isBlank()) {
            throw new IllegalStateException("Configura ADMIN_PASSWORD para crear el administrador inicial");
        }

        Usuario admin = new Usuario();
        admin.setNombreUsuario("Admin");
        admin.setEmailUsuario(adminEmail);
        admin.setContraseñaUsuario(passwordEncoder.encode(adminPassword));
        admin.setRolUsuario("ADMIN");
        admin.setCorreoVerificado(true);
        usuarioRepo.save(admin);
        log.info("Administrador inicial creado");
    }
}
