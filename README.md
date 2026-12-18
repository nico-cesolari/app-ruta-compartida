# Ruta Compartida

Aplicación de viajes compartidos para iOS y Android, desarrollada con React Native + Expo. La carpeta `backend/` contiene la API que necesita la app para autenticación, perfiles, viajes, reservas, mensajería y persistencia.

## Qué contiene este paquete

- `mobile/`: aplicación móvil única para iOS y Android, con su código TypeScript y proyectos nativos.
- `backend/`: API FastAPI, reglas de negocio, persistencia, migraciones y worker.
- `scripts/`: utilidades de configuración y ejecución.
- `docs/`: documentación técnica y funcional.

No se incluye una web independiente, Docker, Docker Compose, Caddy, dependencias instaladas ni una base de datos con datos de usuarios. **El backend no se elimina**: la aplicación móvil depende de él y no puede iniciar sesión ni guardar viajes sin esa API.

## Requisitos

- macOS para compilar y ejecutar en un iPhone.
- Python 3.12.
- Node.js 22.13 o superior y npm.
- Xcode instalado para compilar el cliente nativo iOS.
- iPhone y Mac conectados a la misma red Wi-Fi.

Google Sign-In usa un módulo nativo, por lo que necesitás tener instalada la app **Ruta Compartida Development Client**. Expo Go no contiene ese módulo y no sirve para probar ese flujo.

## Primera instalación

Desde la carpeta raíz del proyecto. **Antes de ejecutar el primer script**, si querés conservar tus cuentas de Supabase, copiá el `.env` completo de la raíz del proyecto anterior; los pasos están en «Base de datos y cuentas» más abajo.

```bash
chmod +x preparar_entorno.sh iniciar_todo.sh dev.sh
./preparar_entorno.sh
```

El script crea el entorno virtual de Python, instala las dependencias del backend y ejecuta `npm ci` en `mobile/`. También crea `.env` desde `.env.example` y genera un secreto JWT solo para un entorno local vacío. Si conectás Supabase, conservá el `JWT_SECRET` original. El script comprueba que haya espacio de disco suficiente antes de instalar las dependencias móviles. No necesitás Docker.

## Iniciar la aplicación

```bash
./iniciar_todo.sh
```

## Verificar y matar procesos
echo "========== PROCESOS =========="
ps -p PID1,PID2 -o pid,ppid,pgid,lstart,command
kill PID1 PID2

El comando inicia:

- API local en `http://localhost:8102/mobile`.
- Worker de tareas y notificaciones.
- Metro/Expo en el puerto `9000`.

Para comprobar que la API está lista:

```bash
curl -i http://127.0.0.1:8102/mobile/health
```

La respuesta esperada es HTTP 200 y `{"estado":"ok", ...}`.

Abrí el QR desde **Ruta Compartida Development Client** en el iPhone. El script detecta la IP Wi-Fi de la Mac y configura la URL que usa el teléfono. Si no la detecta, indicá la IP manualmente:

```bash
MOBILE_METRO_HOST=192.168.1.25 ./iniciar_todo.sh
```

Reemplazá esa IP por la de tu Mac. No uses `localhost` como URL de API en un teléfono físico.

## Base de datos y cuentas

La configuración inicial usa SQLite local (`backend/app.db`). Es una base nueva: no contiene usuarios existentes. Para Supabase, usá `DATABASE_URL` con Transaction Pooler (6543) para las consultas normales. No uses Session Pooler (5432) en `DATABASE_URL`: puede agotar el máximo de clientes de Supabase. Solo configurá `CHAT_PUBSUB_DATABASE_URL` con Session Pooler (5432) cuando necesites `LISTEN/NOTIFY` entre instancias. La guía `CONFIGURACION_Y_ARRANQUE.md` contiene los pasos para conservar la base existente.

Para recuperar las cuentas y los datos que ya existen en tu proyecto Supabase, conservá la configuración original antes de preparar el proyecto:

1. En la carpeta de tu proyecto anterior, hacé una copia segura del `.env` que estaba en la **raíz** (no los archivos `backend/.env` ni `mobile/.env.local`).
2. Copiá ese `.env` completo a la raíz de esta carpeta nueva, antes de ejecutar `./preparar_entorno.sh`. El script conserva los archivos `.env` existentes.
3. En el `.env` nuevo, dejá `EXPO_PUBLIC_API_BASE_URL=` vacío. `./iniciar_todo.sh` fuerza la URL de la API local, aunque el archivo anterior tuviera la URL de Render.

Es importante conservar también `JWT_SECRET` y las claves de cifrado/índice que estén configuradas: el backend las utiliza para validar credenciales y leer datos protegidos existentes. No generes claves nuevas ni reemplaces esos valores cuando apuntes a la base actual. La configuración original ya tenía `DATABASE_URL` apuntando a Supabase; al conservar ese `.env`, la API local se conecta a la misma base y no crea otra.

Si no tenés el `.env` anterior o preferís empezar con una base vacía, dejá que `preparar_entorno.sh` cree uno desde `.env.example`. En ese caso se usa SQLite local y las cuentas remotas no aparecen.

**No ejecutes `./iniciar_todo.sh --seed` contra tu base real de Supabase.** El seed es solo para una base local descartable. Para iniciar normalmente usá `./iniciar_todo.sh`, sin `--seed`.

Si querés datos ficticios para probar en SQLite, ejecutá:

```bash
./iniciar_todo.sh --seed-only
./iniciar_todo.sh
```

El seed no reemplaza usuarios reales ni credenciales de producción.

## Aplicar Seed
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt

APP_ENV=development \
DATABASE_URL= \
SUPABASE_DB_URL= \
DB_PATH=./ruta_demo.db \
python seed_demo.py

## Inicio de sesión

- **Correo y contraseña:** usa los usuarios guardados en la base configurada.
- **Google:** `GOOGLE_CLIENT_ID` queda vacío en `.env.example`; copiá el ID público del cliente web desde el entorno OAuth que administra el proyecto. Para iOS/Android, el proveedor también debe tener registrados el Bundle ID/paquete y las huellas de firma correspondientes. Si usás un cliente OAuth iOS separado, completá `GOOGLE_CLIENT_ID_IOS` y `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`. Si Google no está configurado, la API puede iniciar y ese proveedor responde con un error explícito de configuración; correo y Apple no dependen de Google.
- **Apple:** la API local usa `com.nicocesolari.rutacompartida` como audiencia del token, de acuerdo con el Bundle ID de `mobile/app.json`. La app ID de Apple debe tener habilitado **Sign in with Apple**.

El mensaje «Tu sesión venció» ya no se usa para ocultar un rechazo durante `/auth/login`, `/auth/google` o `/auth/apple`: esos errores se traducen como errores de credenciales/proveedor. Para endpoints protegidos, un HTTP 401 sí se trata como sesión no autorizada.

## Configuración y seguridad

- `.env` es local y no se incluye en este ZIP. Se genera desde `.env.example` al preparar el entorno; para conservar tus cuentas, recuperá el `.env` original de la raíz según las instrucciones anteriores.
- `.env.example` es una plantilla sin credenciales ni identificadores OAuth privados/públicos específicos del proyecto.
- La URL de API del lanzador local se fuerza a la IP LAN de la Mac. Solo se usa una URL remota si la pasás explícitamente como variable de entorno al ejecutar el script.
- No reemplaces ni publiques tus claves privadas de Supabase, Apple, Google, Mercado Pago o JWT.
- `mobile/ios` y `mobile/android` se conservan porque son necesarios para los módulos nativos.

## Comandos útiles

```bash
# Preparar dependencias después de descargar el proyecto
./preparar_entorno.sh

# Iniciar todo
./iniciar_todo.sh

# Iniciar solo API y worker
./iniciar_todo.sh --backend-only

# Cargar datos ficticios en SQLite local
./iniciar_todo.sh --seed-only

# Validaciones móviles
cd mobile
npm run typecheck
npm test -- --runInBand
```
