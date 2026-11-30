# TeraPadel

Aplicación de reservas de pistas de pádel con Spring Boot, React y MongoDB.

## Arranque con Docker

1. Inicia Docker Desktop o el motor Docker con Compose v2.
2. Desde la raíz, copia `.env.example` a `.env` (`cp .env.example .env` en Bash o `Copy-Item .env.example .env` en PowerShell).
3. Define `JWT_SECRET` en `.env` con una clave aleatoria de al menos 32 caracteres. Si dejas `ADMIN_PASSWORD` vacío, el backend genera la contraseña del administrador al crearlo y la imprime en sus logs.
4. Ejecuta `docker compose up --build -d` y abre <http://localhost:3000>.

- API en <http://localhost:8090/api> y Swagger UI en <http://localhost:8090/reserva-padel-ui>.
- Consulta el arranque y la contraseña generada con `docker compose logs -f backend`.
- Detén el proyecto con `docker compose down`. MongoDB conserva sus datos en el volumen de Compose.

Si vas a publicar la aplicación, rellena `REACT_APP_CONTACTO_PUBLICO` con el correo público de soporte y privacidad en el `.env` de Compose. Este valor se muestra en el frontend y se incorpora al compilar. Revisa la identificación del responsable y completa la política de privacidad con la base jurídica, destinatarios, transferencias y plazos de conservación que correspondan a tu instalación.

## Imágenes y recuperación de contraseña

Las imágenes JPG y PNG subidas desde Administración se guardan en el volumen `imagenes-data`. Haz copia de ese volumen junto con `mongo-data` para conservar tanto las fichas como sus imágenes.

Para activar la recuperación de contraseña, configura `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` y `MAIL_FROM` en `.env`. Ajusta `RECUPERACION_FRONTEND_URL` a la URL desde la que se usa el sitio. El enlace vence a los 30 minutos y admite un solo uso.

Activa `MAIL_NOTIFICACIONES=true` para enviar confirmaciones, recordatorios y avisos de franjas liberadas con el mismo SMTP.

## Preparar un despliegue

Sirve la aplicación con HTTPS mediante un proxy inverso que apunte al frontend de Compose. El navegador accede a la API bajo `/api` en el mismo dominio. Configura `RECUPERACION_FRONTEND_URL` y `CORS_ALLOWED_ORIGINS` con el origen público, por ejemplo `https://padel.example.com`, y conserva la API y MongoDB en la red privada.

### Copia verificada

Con el proyecto arrancado y durante un periodo sin escrituras, ejecuta `pwsh -File scripts/copia-seguridad.ps1`. Guarda MongoDB y las imágenes en `.backups/`, calcula sus huellas SHA-256 y restaura ambos archivos en un contenedor temporal. `verificacion.txt` indica cuántos clubes, pistas, reservas e imágenes se recuperaron. Conserva ambas partes de la copia juntas en un almacenamiento privado.

## Integración continua

El job de backend ejecuta `sh ./mvnw -B verify` con Java 21 y MongoDB en `127.0.0.1:27017`. El job de frontend usa Node 22, instala con `npm ci`, compila con `npm run build` y ejecuta las pruebas con `npm test -- --watchAll=false --runInBand`. Cada job se ejecuta en el directorio de su aplicación.
