package com.TeraPadel.AplicacionReservaPadel.controller;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;

@RestController
@RequestMapping("/api/imagenes")
public class ImagenController {
    private static final long LIMITE = 5L * 1024 * 1024;
    private final Path carpeta;

    public ImagenController(@Value("${app.imagenes.directorio:./uploads}") String directorio) {
        this.carpeta = Path.of(directorio).toAbsolutePath();
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, String> subir(@RequestParam("archivo") MultipartFile archivo) throws IOException {
        if (archivo.isEmpty() || archivo.getSize() > LIMITE) {
            throw new IllegalArgumentException("Selecciona una imagen de hasta 5 MB");
        }

        String extension;
        try (var datos = ImageIO.createImageInputStream(archivo.getInputStream())) {
            var lectores = ImageIO.getImageReaders(datos);
            if (!lectores.hasNext()) throw new IllegalArgumentException("Solo se admiten imágenes JPG y PNG");
            var lector = lectores.next();
            try {
                lector.setInput(datos);
                String formato = lector.getFormatName().toLowerCase(Locale.ROOT);
                if (!formato.equals("jpeg") && !formato.equals("png")) {
                    throw new IllegalArgumentException("Solo se admiten imágenes JPG y PNG");
                }
                if (lector.getWidth(0) > 6000 || lector.getHeight(0) > 6000) {
                    throw new IllegalArgumentException("El ancho y alto máximos son de 6000 píxeles");
                }
                extension = formato.equals("jpeg") ? ".jpg" : ".png";
            } finally {
                lector.dispose();
            }
        } catch (javax.imageio.IIOException error) {
            throw new IllegalArgumentException("No se pudo leer la imagen");
        }

        Files.createDirectories(carpeta);
        String nombre = UUID.randomUUID() + extension;
        Path destino = carpeta.resolve(nombre);
        try (var datos = archivo.getInputStream()) {
            Files.copy(datos, destino);
        } catch (IOException error) {
            Files.deleteIfExists(destino);
            throw error;
        }
        return Map.of("ruta", "/imagenes/" + nombre);
    }

    @GetMapping("/{nombre}")
    public ResponseEntity<FileSystemResource> mostrar(@PathVariable String nombre) {
        if (!nombre.matches("[0-9a-f-]{36}\\.(?:jpg|png)")) return ResponseEntity.notFound().build();
        Path archivo = carpeta.resolve(nombre);
        if (!Files.isRegularFile(archivo)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok()
                .contentType(nombre.endsWith(".png") ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG)
                .cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic().immutable())
                .body(new FileSystemResource(archivo));
    }
}
