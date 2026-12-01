package com.TeraPadel.AplicacionReservaPadel.config;

import com.TeraPadel.AplicacionReservaPadel.exception.ReservaConflictoException;
import com.TeraPadel.AplicacionReservaPadel.model.Club;
import com.TeraPadel.AplicacionReservaPadel.model.IntentoReserva.Solicitud;
import com.TeraPadel.AplicacionReservaPadel.model.Pista;
import com.TeraPadel.AplicacionReservaPadel.model.Usuario;
import com.TeraPadel.AplicacionReservaPadel.service.ConfirmacionReserva;
import com.TeraPadel.AplicacionReservaPadel.service.Disponibilidad;
import java.time.LocalDate;
import java.util.List;
import org.bson.Document;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@Profile("demo-local | demo-public")
public class DemoInitializer implements CommandLineRunner {
    private static final String MONTEVERDE = "demo-monteverde";
    private static final String RIO = "demo-rio";
    private static final String JUGADOR = "demo-jugador";
    private static final String PISTA_MUESTRA = "demo-rio-2";
    private static final List<String> HORARIO = List.of("10:00", "10:30", "11:00", "11:30",
            "12:00", "12:30", "17:00", "17:30", "18:00", "18:30", "19:00", "19:30");

    private final MongoTemplate mongo;
    private final PasswordEncoder encoder;
    private final ConfirmacionReserva confirmacion;
    private final Environment entorno;
    private final String claveJugador;

    public DemoInitializer(MongoTemplate mongo, PasswordEncoder encoder, ConfirmacionReserva confirmacion,
            Environment entorno, @Value("${app.demo.jugador-password:}") String claveJugador) {
        this.mongo = mongo;
        this.encoder = encoder;
        this.confirmacion = confirmacion;
        this.entorno = entorno;
        this.claveJugador = claveJugador;
    }

    @Override
    public void run(String... args) {
        boolean local = entorno.acceptsProfiles(Profiles.of("demo-local"));
        boolean publica = entorno.acceptsProfiles(Profiles.of("demo-public"));
        String base = local ? "terapadel_demo" : "terapadel_portfolio";
        if (local == publica || !mongo.getDb().getName().equals(base)) {
            throw new IllegalStateException("El perfil de demo exige su propia base de datos: " + base);
        }

        usuario(JUGADOR, "jugador", "Jugador Demo", "USER", claveJugador, List.of());
        if (local) {
            usuario("demo-gestor", "gestor", "Gestor Demo", "CLUB_MANAGER",
                    entorno.getRequiredProperty("app.demo.gestor-password"), List.of(MONTEVERDE));
            usuario("demo-admin", "admin", "Administrador Demo", "ADMIN",
                    entorno.getRequiredProperty("app.demo.admin-password"), List.of());
        }
        club(MONTEVERDE, "Club Pádel Monteverde", "Avenida del Parque, 12 · Madrid", "/demo/monteverde.webp");
        club(RIO, "Pádel Río Arena", "Paseo del Río, 24 · Getafe", "/demo/rio.png");
        pista("demo-monteverde-1", MONTEVERDE, "Pista Central", "/demo/monteverde.webp");
        pista("demo-monteverde-2", MONTEVERDE, "Pista Cristal", "/demo/monteverde.webp");
        pista("demo-rio-1", RIO, "Pista Río", "/demo/rio.png");
        pista(PISTA_MUESTRA, RIO, "Pista Arena", "/demo/rio.png");
        reservaDeMuestra();
    }

    private void usuario(String id, String alias, String nombre, String rol, String clave, List<String> clubes) {
        if (clave.length() < 12 || clave.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
            throw new IllegalStateException("Configura una contraseña de demo de 12 a 72 bytes");
        }
        if (mongo.exists(porId(id), Usuario.class)) return;
        mongo.upsert(porId(id), new Update().setOnInsert("emailUsuario", alias + "@terapadel.test")
                .setOnInsert("nombreUsuario", nombre).setOnInsert("rolUsuario", rol).setOnInsert("correoVerificado", true)
                .setOnInsert("contraseñaUsuario", encoder.encode(clave)).setOnInsert("clubesGestionados", clubes), Usuario.class);
    }

    private void club(String id, String nombre, String direccion, String imagen) {
        mongo.upsert(porId(id), new Update().setOnInsert("nombreClub", nombre).setOnInsert("direccionClub", direccion)
                .setOnInsert("imagenClub", imagen), Club.class);
    }

    private void pista(String id, String club, String nombre, String imagen) {
        mongo.upsert(porId(id), new Update().setOnInsert("idClub", club).setOnInsert("nombrePista", nombre)
                .setOnInsert("imagenPista", imagen).setOnInsert("horario", HORARIO), Pista.class);
    }

    private void reservaDeMuestra() {
        var referencia = porId("reserva-muestra");
        var hoy = Disponibilidad.ahora().toLocalDate();
        mongo.upsert(referencia, new Update().setOnInsert("dia", hoy.plusDays(2).toString()), Document.class, "demo_datos");
        var muestra = mongo.findOne(referencia, Document.class, "demo_datos");
        var dia = LocalDate.parse(muestra.getString("dia"));
        if (!dia.isAfter(hoy)) {
            var siguiente = hoy.plusDays(2);
            mongo.updateFirst(Query.query(Criteria.where("_id").is("reserva-muestra").and("dia").is(dia.toString())),
                    Update.update("dia", siguiente.toString()), "demo_datos");
            dia = siguiente;
        }
        try {
            confirmacion.confirmar(JUGADOR, "muestra-demo-" + dia,
                    new Solicitud(PISTA_MUESTRA, JUGADOR, dia.atTime(12, 0), dia.atTime(12, 30), "ACTIVA"));
        } catch (ReservaConflictoException ocupada) {
            LoggerFactory.getLogger(DemoInitializer.class).info("La franja de muestra ya está ocupada.");
        }
    }

    private static Query porId(String id) {
        return Query.query(Criteria.where("_id").is(id));
    }
}
