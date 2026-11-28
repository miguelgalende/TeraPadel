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

## Integración continua

El job de backend ejecuta `sh ./mvnw -B verify` con Java 21 y MongoDB en `127.0.0.1:27017`. El job de frontend usa Node 22, instala con `npm ci`, compila con `npm run build` y ejecuta las pruebas con `npm test -- --watchAll=false --runInBand`. Cada job se ejecuta en el directorio de su aplicación.
