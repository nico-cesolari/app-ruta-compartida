<!-- Archivo: docs/operaciones/ejecutar-y-probar.md -->
# Ejecutar y probar Ruta Compartida

La aplicación utiliza Expo Development Client y una única API FastAPI organizada como monolito modular. Docker Compose inicia primero las migraciones, luego la API, el worker, la web React y, cuando se solicita, Metro.

## Requisitos

- Docker Desktop instalado y en ejecución.
- Node.js 22 para builds locales (no es necesario para el flujo Docker).
- EAS CLI solo para generar o distribuir builds.
- Ruta Compartida Development Client instalada en iOS o Android.
- Mac y teléfono conectados a la misma red Wi-Fi.

## Preparar por primera vez

Desde la raíz del repositorio:

```bash
./preparar_entorno.sh
```

El script crea `.env` desde `.env.docker.example` si todavía no existe, genera un `JWT_SECRET` aleatorio local cuando falta o conserva un marcador de ejemplo, valida la configuración de Compose y construye los servicios principales.

## Arrancar el entorno

Para iniciar con datos ficticios:

```bash
./iniciar_todo.sh --seed
```

Para iniciar sin datos ficticios:

```bash
./iniciar_todo.sh
```

Para cargar la demo y detener la API sin abrir Metro:

```bash
./iniciar_todo.sh --seed-only
```

Compose ejecuta el servicio `migraciones` antes de la API. Si el comando de migración falla, el backend no arranca. El proceso HTTP productivo no ejecuta DDL ni re-cifrado de correos en su `lifespan`; solo valida que las tablas principales estén presentes. En desarrollo y tests, FastAPI conserva el bootstrap automático para facilitar los entornos efímeros.

El servicio `worker` se inicia después de que la API supera su healthcheck. Ejecuta outbox de notificaciones, expiración de licencias, limpieza de ubicaciones y reintentos de eliminación de objetos de Storage.

## Servicios locales

| Servicio | Dirección |
|---|---|
| API / health | http://localhost:8102/health |
| API móvil / health | http://localhost:8102/mobile/health |
| OpenAPI (solo development/test) | http://localhost:8102/openapi.json |
| Web React | http://localhost:5173 |
| Portal de usuarios | http://localhost:5173/portal |
| Metro Development Client | puerto 9000 |

El teléfono usa la IP LAN de la Mac, no `localhost`. Si el equipo tiene varias interfaces de red, indicá la dirección Wi-Fi:

```bash
MOBILE_METRO_HOST=192.168.x.x ./iniciar_todo.sh --seed
```

El firewall debe permitir conexiones a los puertos 9000, 5173 y 8102. Si querés abrir la web desde otro dispositivo de la red, usá `http://IP-LAN-DE-LA-MAC:5173`.

## Validar backend y frontend

Desde la raíz:

```bash
docker compose ps
docker compose logs -f migraciones
docker compose logs -f api
docker compose logs -f worker
docker compose logs -f web
docker compose run --rm web npm run typecheck
docker compose run --rm web npm run build
```

Para ejecutar validaciones móviles:

```bash
docker compose --profile mobile run --rm expo-dev-client npm run typecheck
docker compose --profile mobile run --rm expo-dev-client npm run lint
docker compose --profile mobile run --rm expo-dev-client npm test
docker compose --profile mobile run --rm expo-dev-client npx expo-doctor
```

Desde `backend/` también se pueden ejecutar las pruebas y lint localmente:

```bash
python -m pytest -q
ruff check .
```

El pre-commit ejecuta Ruff y la suite de Pytest antes de confirmar cambios. Instalalo una vez con:

```bash
python -m pip install -r requirements-dev.txt
pre-commit install
```

## Migraciones manuales

Para aplicar el esquema en un entorno que no use Compose, configurá todas las variables del mismo entorno (base de datos, claves K1 y cuentas administrativas si es producción) y ejecutá:

```bash
cd backend
python migrate.py
```

No ejecutes varias instancias del migrador a la vez. El proceso utiliza los adaptadores y esquemas propietarios actuales; esta separación evita que varios workers HTTP compitan por el bootstrap. La adopción de un historial versionado de migraciones y una herramienta como Alembic sigue siendo una tarea de evolución distinta.

## Acceso al panel administrativo

En desarrollo, `iniciar_todo.sh` genera una contraseña local para el usuario `admin` si todavía no existe y la guarda en `.env` como `SUPPORT_ADMIN_TOKEN`. Esta compatibilidad no está habilitada en producción.

En producción se requiere `SUPPORT_ADMIN_ACCOUNTS_JSON` con cuentas individuales, hash Argon2id y secreto TOTP. Para generar una credencial:

```bash
cd backend
python generar_credenciales_admin.py operador
```

Guardá `usuario`, `password_hash` y `totp_secret` en el gestor de secretos. Al configurar la variable JSON en un archivo `.env`, encerrá el valor completo entre comillas simples para preservar los caracteres `$` del hash Argon2id. No guardes credenciales reales en Git. La API falla al iniciar en producción si la lista de cuentas está vacía.

## Datos demo

Con `--seed`, el script carga y valida los registros en la misma persistencia utilizada por la API:

- Pasajero: `pasajero@rutacompartida.demo` / `RutaDemo2026!`
- Conductora: `conductora@rutacompartida.demo` / `RutaDemo2026!`
- Conductor: `conductor@rutacompartida.demo` / `RutaDemo2026!`
- Pasajera 2: `pasajero2@rutacompartida.demo` / `RutaDemo2026!`

Son cuentas locales para desarrollo. El seed remoto requiere habilitación explícita y no se ejecuta por defecto.

## Detener y conservar datos

```bash
docker compose --profile mobile down
```

Los datos SQLite se conservan en el volumen Docker. Para eliminar también los datos persistidos (acción destructiva):

```bash
docker compose --profile mobile down --volumes
```

