package com.TeraPadel.AplicacionReservaPadel.controller;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
@Profile("demo-public")
public class DemoPublicaController {
    @GetMapping({ "/login", "/home", "/pista", "/reservas", "/mi-cuenta", "/partido/{codigo}", "/partidos-abiertos",
            "/aviso-legal", "/privacidad", "/cookies", "/condiciones-de-uso", "/ayuda" })
    String portadaReact() {
        return "forward:/index.html";
    }
}
