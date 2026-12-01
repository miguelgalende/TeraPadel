# TeraPadel

Aplicación de reservas de pistas de pádel con Spring Boot, React y MongoDB.

La [guía de TeraPadel en PDF](docs/Guia-TeraPadel.pdf) recoge las funciones para jugadores, gestores y administradores, junto con el arranque en local y el mantenimiento.

## Arranque con Docker

1. Inicia Docker Desktop o el motor Docker con Compose v2.
2. Desde la raíz, copia `.env.example` a `.env` (`cp .env.example .env` en Bash o `Copy-Item .env.example .env` en PowerShell).
3. Define `JWT_SECRET` en `.env` con una clave aleatoria de al menos 32 caracteres. Si es el primer arranque, configura también `ADMIN_EMAIL` y `ADMIN_PASSWORD` para crear el administrador inicial.
4. Ejecuta `docker compose up --build -d` y abre <http://localhost:3000>.

- API en <http://localhost:8090/api> y Swagger UI en <http://localhost:8090/reserva-padel-ui>.
- Consulta el arranque con `docker compose logs -f backend`.
- Detén el proyecto con `docker compose down`. MongoDB conserva sus datos en el volumen de Compose.

Si vas a publicar la aplicación, rellena `REACT_APP_CONTACTO_PUBLICO` con el correo público de soporte y privacidad en el `.env` de Compose. Este valor se muestra en el frontend y se incorpora al compilar. Revisa la identificación del responsable y completa la política de privacidad con la base jurídica, destinatarios, transferencias y plazos de conservación que correspondan a tu instalación.

## Imágenes y correo de cuenta

Las imágenes JPG y PNG subidas desde Administración se guardan en el volumen `imagenes-data`. Haz copia de ese volumen junto con `mongo-data` para conservar tanto las fichas como sus imágenes.

Para habilitar el registro y enviar correos de cuenta, configura `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, `MAIL_AUTH` y `MAIL_STARTTLS` en `.env` según el servidor SMTP. Usa `FRONTEND_PUBLIC_URL` para fijar la URL pública. `RECUPERACION_FRONTEND_URL` sigue admitida como valor alternativo.

Las cuentas nuevas se activan al confirmar el correo. Las cuentas creadas antes de este cambio conservan el acceso y el administrador inicial queda habilitado desde su creación. El enlace de verificación vence a las 24 horas y el de recuperación a los 30 minutos. Cada enlace sirve una vez. Renovarlo invalida el anterior de la misma finalidad. El reenvío y la recuperación admiten un envío por minuto y cinco por hora por correo y finalidad, en ventanas horarias. Al aplicar una contraseña nueva se invalidan los JWT emitidos con la anterior. La verificación del correo conserva su estado.

Activa `MAIL_NOTIFICACIONES=true` para enviar confirmaciones, recordatorios y avisos de franjas liberadas con el mismo SMTP.

### Probar con Mailpit

1. Añade estos valores a tu `.env` local. Mailpit recibe el correo en la red de Compose y muestra los mensajes en [localhost:8025](http://localhost:8025). [Documentación de Mailpit](https://mailpit.axllent.org/docs/install/docker/)

   ```dotenv
   MAIL_HOST=mailpit
   MAIL_PORT=1025
   MAIL_USERNAME=
   MAIL_PASSWORD=
   MAIL_FROM=soporte@terapadel.test
   MAIL_AUTH=false
   MAIL_STARTTLS=false
   FRONTEND_PUBLIC_URL=http://localhost:3000
   ```

2. Ejecuta `docker compose --profile mailpit up --build -d` y registra una cuenta de prueba en [TeraPadel](http://localhost:3000). Intenta entrar con su contraseña y comprueba el aviso de cuenta pendiente.
3. Abre el mensaje de verificación en Mailpit, sigue el enlace, pulsa **Confirmar correo** e inicia sesión. Prueba a volver a abrir el enlace para comprobar el aviso de enlace usado.
4. Desde el login, pulsa **¿Has olvidado tu contraseña?**, indica el correo y abre el segundo mensaje en Mailpit. Introduce y confirma la nueva contraseña. Comprueba el regreso al login y que puedes entrar con la nueva clave.

## Preparar un despliegue

Sirve la aplicación con HTTPS mediante un proxy inverso que apunte al frontend de Compose. El navegador accede a la API bajo `/api` en el mismo dominio. Configura `FRONTEND_PUBLIC_URL` y `CORS_ALLOWED_ORIGINS` con el origen público, por ejemplo `https://padel.example.com`, y conserva la API y MongoDB en la red privada.

### Copia verificada

Con el proyecto arrancado y durante un periodo sin escrituras, ejecuta `pwsh -File scripts/copia-seguridad.ps1`. Guarda MongoDB y las imágenes en `.backups/`, calcula sus huellas SHA-256 y restaura ambos archivos en un contenedor temporal. `verificacion.txt` indica cuántos clubes, pistas, reservas e imágenes se recuperaron. Conserva ambas partes de la copia juntas en un almacenamiento privado.

## Integración continua

El job de backend ejecuta `sh ./mvnw -B verify` con Java 21 y MongoDB en `127.0.0.1:27017`. El job de frontend usa Node 22, instala con `npm ci`, compila con `npm run build` y ejecuta las pruebas con `npm test -- --watchAll=false --runInBand`. Cada job se ejecuta en el directorio de su aplicación.

## Confirmaciones de reserva y reintentos

`POST /api/reservas/crear` acepta la cabecera opcional `Idempotency-Key` con 1 a 128 caracteres ASCII visibles. Usa una clave aleatoria por intento. Tras un fallo de red o una respuesta `503`, repite la petición con el mismo JWT, la misma clave y los mismos datos. La respuesta `200` conserva su formato y su `idReserva`. Una clave del mismo usuario con un cuerpo válido distinto recibe `409`. Los clientes sin cabecera siguen usando el flujo anterior.

MongoDB guarda cada intento en `intentos_reserva`, identificado por una huella de la clave y del usuario autenticado. La decisión y la ocupación de los bloques se escriben juntas en la pista. La reserva se inserta con un identificador fijo para ese intento y la cola de correo usa un identificador único para la confirmación. Si el proceso se interrumpe, repetir la petición o esperar al recuperador periódico permite completar el intento desde el último paso guardado. Un intento que ya ocupó los bloques conserva esa decisión tras un reinicio. Si todavía no ocupó la pista y el horario ya empezó, se resuelve como conflicto.

El intento se conserva **siete días desde que se completa**. Mientras está pendiente permanece disponible para recuperación. El índice TTL elimina los intentos completados al vencer. Si la reserva se cancela durante el periodo de retención, repetir la confirmación devuelve el mismo identificador y el estado de cancelación, sin volver a ocupar la pista. Una vez eliminado el intento, el servidor puede tratar la clave como nueva. La colección, el índice y los campos de recuperación se incorporan sin migrar reservas existentes ni cambiar la topología de MongoDB.

### Reproducir con MongoDB real

Arranca un MongoDB de pruebas separado de la instancia local de la aplicación.

```bash
docker run --rm -d --name terapadel-mongo-test -p 127.0.0.1:27027:27017 mongo:7.0
cd backend
SPRING_DATA_MONGODB_URI=mongodb://127.0.0.1:27027/terapadel_test \
SPRING_DATA_MONGODB_AUTO_INDEX_CREATION=true \
sh ./mvnw -B verify
```

`MejorasIntegracionTest` coordina las peticiones simultáneas mediante una barrera y comprueba las respuestas HTTP y los documentos guardados. Cubre la doble confirmación de una franja, la carrera entre edición y cancelación, el aforo de un partido, los permisos de un gestor y los reintentos por clave. También inicia el recuperador con datos que representan una interrupción después de ocupar la franja, antes y después de guardar la reserva.

Para comprobarlo desde la app, selecciona una pista y un horario. Tras un fallo de red vuelve a pulsar **Confirmar reserva** con la misma selección y comprueba en la pestaña Red del navegador que se repite `Idempotency-Key`. Si cambias la selección, la siguiente petición lleva una clave distinta.
