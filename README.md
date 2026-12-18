# Ruta Compartida

Aplicación de viajes compartidos para iOS y Android, desarrollada con React Native, Expo y TypeScript. El proyecto incluye un backend modular desarrollado con FastAPI y Python, responsable de la autenticación, los perfiles, los viajes, las reservas, la mensajería, las notificaciones y la persistencia.

## Contenido del proyecto

- `mobile/`: aplicación móvil única para iOS y Android, código TypeScript y proyectos nativos.
- `backend/`: API FastAPI, módulos de negocio, persistencia, migraciones y worker de tareas.
- `scripts/`: utilidades de configuración, seguridad y ejecución.
- `docs/`: documentación técnica, funcional, operativa y de arquitectura.
- `preparar_entorno.sh`: preparación de dependencias y entorno local.
- `iniciar_todo.sh`: ejecución de los servicios necesarios para desarrollar y probar la aplicación.

El proyecto no incluye una web independiente, Docker, Docker Compose ni Caddy.

**El backend es un componente necesario:** la aplicación móvil depende de la API para iniciar sesión, consultar información y guardar operaciones. No se debe eliminar ni reemplazar su lógica por implementaciones independientes dentro de la aplicación móvil.

## Arquitectura

Ruta Compartida utiliza una arquitectura de monolito modular en el backend. Los módulos mantienen responsabilidades separadas y exponen sus operaciones mediante la API.

La aplicación móvil consume esa API y organiza su código en capas de presentación, aplicación, dominio e infraestructura.

La estructura principal es:

```text
ruta-compartida/
├── backend/
│   ├── compartido/
│   ├── modulos/
│   ├── app.py
│   ├── worker.py
│   ├── migrate.py
│   ├── requirements.txt
│   └── .env.example
├── mobile/
│   ├── src/
│   ├── android/
│   ├── ios/
│   ├── App.tsx
│   ├── app.json
│   └── package.json
├── docs/
├── scripts/
├── preparar_entorno.sh
├── iniciar_todo.sh
├── CONFIGURACION_Y_ARRANQUE.md
└── README.md
```

La persistencia y las reglas de negocio pertenecen al backend. La aplicación móvil no debe duplicar reglas críticas de autorización, reservas, pagos o disponibilidad.

## Requisitos

Para desarrollar y ejecutar el proyecto necesitás:

- macOS.
- Python 3.12.
- Node.js 22.13 o superior.
- npm.
- Xcode para compilar y ejecutar la aplicación en iOS.
- Un iPhone y una Mac conectados a la misma red Wi-Fi para probar mediante la red local.
- Android Studio y el SDK de Android si necesitás compilar o ejecutar el proyecto en Android.

Google Sign-In utiliza un módulo nativo. Para probarlo necesitás instalar **Ruta Compartida Development Client**. Expo Go no incluye ese módulo y no permite probar ese flujo.

## Primera instalación

Desde la raíz del proyecto:

```bash
chmod +x preparar_entorno.sh iniciar_todo.sh
./preparar_entorno.sh
```

El script prepara el entorno de desarrollo, las dependencias del backend y las dependencias móviles.

También comprueba el espacio disponible antes de instalar las dependencias móviles.

Antes de ejecutar la preparación, revisá la configuración local y, si vas a reutilizar una base de datos existente, conservá las claves originales.

La guía `CONFIGURACION_Y_ARRANQUE.md` contiene instrucciones adicionales de instalación y configuración.

No necesitás Docker ni Docker Compose.

## Configuración del entorno

La configuración local se mantiene fuera del control de versiones.

El backend incluye una plantilla de referencia en:

```text
backend/.env.example
```

La configuración real debe mantenerse en archivos `.env` locales o variables de entorno del proceso, según corresponda.

No subas archivos `.env` reales ni claves privadas a Git.

Para producción, las credenciales deben suministrarse mediante un gestor de secretos o variables protegidas del entorno de ejecución.

### Variables importantes

Entre las variables que pueden necesitar configuración se encuentran:

| Variable | Uso |
|---|---|
| `APP_ENV` | Entorno de ejecución. |
| `DATABASE_URL` | Conexión principal a PostgreSQL. |
| `JWT_SECRET` | Firma y validación de tokens compatibles. |
| `ACCESS_TOKEN_SIGNING_KEY_K1` | Firma de tokens de acceso. |
| `EMAIL_ENCRYPTION_KEY_K1` | Cifrado de correos electrónicos. |
| `EMAIL_LOOKUP_KEY_K1` | Índices protegidos de correos. |
| `GOOGLE_CLIENT_ID` | Validación de identidad de Google. |
| `APPLE_CLIENT_ID` | Validación de identidad de Apple. |
| `SUPABASE_URL` | Conexión con Supabase Storage y servicios asociados. |
| `SMTP_HOST` | Servidor de correo electrónico. |
| `MERCADOPAGO_ACCESS_TOKEN` | Integración de pagos con Mercado Pago. |
| `GOOGLE_ROUTES_API_KEY` | Integración con Google Routes API. |

No todas las variables son obligatorias para iniciar el entorno local. Los proveedores externos que no estén configurados deben permanecer deshabilitados o responder con errores explícitos de configuración.

## Iniciar la aplicación

Desde la raíz del proyecto:

```bash
./iniciar_todo.sh
```

El lanzador inicia los componentes necesarios para el desarrollo local:

- API FastAPI en el puerto `8102`.
- Worker para tareas y notificaciones.
- Metro/Expo en el puerto `9000`.

La API queda disponible localmente en:

```text
http://localhost:8102/mobile
```

Para comprobar que está funcionando:

```bash
curl -i http://127.0.0.1:8102/mobile/health
```

La respuesta esperada es HTTP 200 y un objeto JSON con el estado `ok`.

### Conexión desde un iPhone

Abrí el QR generado por Metro desde **Ruta Compartida Development Client**.

El lanzador detecta la IP Wi-Fi de la Mac y configura la URL que utiliza el teléfono.

Si la detección automática no funciona, podés indicar la IP manualmente:

```bash
MOBILE_METRO_HOST=192.168.1.25 ./iniciar_todo.sh
```

Reemplazá `192.168.1.25` por la IP local de tu Mac.

Un teléfono físico no debe utilizar `localhost` como dirección de la API, porque `localhost` apunta al propio teléfono.

### Iniciar solamente el backend

Para ejecutar la API y el worker sin iniciar Metro:

```bash
./iniciar_todo.sh --backend-only
```

### Comprobar procesos activos

Para consultar los procesos que utilizan los puertos del backend y Metro:

```bash
lsof -nP -iTCP:8102 -sTCP:LISTEN
lsof -nP -iTCP:9000 -sTCP:LISTEN
```

El resultado muestra los PID de los procesos que están escuchando en esos puertos.

Para detener un proceso concreto, primero identificá su PID y después ejecutá:

```bash
kill PID
```

Reemplazá `PID` por el identificador real del proceso. No ejecutes el comando con un PID inventado ni termines procesos del sistema sin identificarlos.

## Base de datos y cuentas

El backend admite SQLite para desarrollo local y PostgreSQL para entornos compartidos o de producción.

La configuración local inicial puede utilizar una base SQLite nueva:

```text
backend/app.db
```

Una base SQLite nueva no contiene los usuarios ni los datos de una instancia existente.

### Conexión con Supabase

Para utilizar la base PostgreSQL existente de Supabase, configurá `DATABASE_URL` con una cadena de conexión válida.

Para las consultas normales se recomienda utilizar el **Transaction Pooler (puerto 6543)**.

No utilices el Session Pooler en `DATABASE_URL` para las operaciones habituales de la API, ya que puede consumir demasiadas conexiones disponibles.

La variable `CHAT_PUBSUB_DATABASE_URL` permite configurar una conexión independiente para `LISTEN/NOTIFY` del sistema de mensajería. Cuando sea necesaria la conexión persistente, se utiliza el **Session Pooler (puerto 5432)**.

No configures ambas conexiones con el mismo propósito.

### Conservar cuentas y datos existentes

Para reutilizar una instancia de Supabase que ya tiene usuarios:

1. Conservá una copia segura del archivo `.env` original de la raíz del proyecto anterior.
2. Trasladá su configuración a la raíz del proyecto actual antes de ejecutar la aplicación.
3. Conservá `DATABASE_URL` y las claves originales de autenticación, cifrado e índices.
4. Verificá que `EXPO_PUBLIC_API_BASE_URL` quede vacío cuando quieras utilizar el lanzador local.
5. Iniciá la aplicación mediante `./iniciar_todo.sh`.

El lanzador configura la dirección local de la API para el teléfono.

**No generes claves nuevas ni reemplaces las existentes cuando reutilices una base de datos con usuarios y datos protegidos.** El cambio de claves puede impedir validar sesiones o descifrar información almacenada anteriormente.

La configuración detallada se encuentra en `CONFIGURACION_Y_ARRANQUE.md`.

## Datos de prueba y Seed

El seed está destinado exclusivamente a bases de datos locales descartables.

No ejecutes un seed contra una base real de Supabase ni contra la base utilizada por usuarios.

Para crear una base local independiente con datos de prueba:

```bash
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
```

El comando crea o actualiza la base local `backend/ruta_demo.db`.

Para iniciar la API utilizando exactamente esa base:

```bash
APP_ENV=development \
DATABASE_URL= \
SUPABASE_DB_URL= \
DB_PATH=./ruta_demo.db \
python -m uvicorn app:app --host 0.0.0.0 --port 8102 --reload
```

Es importante mantener las mismas variables de entorno al ejecutar el seed y la API. De lo contrario, podrías terminar utilizando dos bases SQLite diferentes.

Las cuentas y credenciales ficticias que genere el seed son únicamente para pruebas locales.

## Inicio de sesión

La aplicación contempla los siguientes proveedores de autenticación:

### Correo y contraseña

Utiliza las cuentas almacenadas en la base configurada para el backend.

### Google

Para habilitar Google Sign-In:

- Configurá `GOOGLE_CLIENT_ID` en el backend.
- Registrá los identificadores OAuth correspondientes a iOS y Android.
- Configurá las huellas de firma necesarias.
- Cuando uses un cliente OAuth independiente para iOS, completá también `GOOGLE_CLIENT_ID_IOS` y `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.

Google utiliza un módulo nativo, por lo que es necesario probarlo con Ruta Compartida Development Client.

### Apple

La API utiliza como audiencia del token el identificador:

```text
com.nicocesolari.rutacompartida
```

Este identificador debe coincidir con el Bundle ID de `mobile/app.json` y con la configuración de Sign in with Apple del portal de desarrolladores de Apple.

La aplicación debe tener habilitada la capacidad nativa correspondiente.

Los errores de autenticación deben distinguir entre credenciales incorrectas, problemas del proveedor y sesiones vencidas. Un rechazo durante el inicio de sesión no debe presentarse incorrectamente como una sesión expirada.

## Plataformas móviles

La carpeta `mobile/` contiene los proyectos nativos:

```text
mobile/
├── android/
└── ios/
```

Ambos proyectos forman parte de la aplicación y deben mantenerse sincronizados con la configuración de Expo y los módulos nativos instalados.

El identificador actual de la aplicación es:

```text
com.nicocesolari.rutacompartida
```

No reemplaces los identificadores de paquete o Bundle ID sin actualizar también las configuraciones nativas y los proveedores de autenticación.

Los archivos de firma y credenciales privadas no deben incorporarse al repositorio.

## Seguridad

Al trabajar con Ruta Compartida:

- No subas archivos `.env` reales.
- No publiques tokens, contraseñas, claves JWT ni claves de cifrado.
- No compartas credenciales privadas de Supabase, Apple, Google o Mercado Pago.
- No reutilices claves de producción en entornos de prueba.
- No ejecutes seeds sobre bases reales.
- Conservá las claves de cifrado e índices cuando mantengas una base existente.
- Utilizá HTTPS en los entornos expuestos a Internet.
- Mantené las validaciones de autorización y las reglas críticas en el backend.
- No expongas adjuntos privados ni información personal mediante URLs públicas permanentes.

La información adicional sobre seguridad, autenticación y protección de datos se encuentra en `docs/`.

## Comandos útiles

### Preparar el entorno

```bash
./preparar_entorno.sh
```

### Iniciar la aplicación completa

```bash
1- ./iniciar_todo.sh
2- ./iniciar_todo.sh --seed
```
### Iniciar solamente backend y worker

```bash
./iniciar_todo.sh --backend-only
```
## Levantar solo el back

LOCAL_APP_ENV=development \
DATABASE_URL= \
SUPABASE_DB_URL= \
CHAT_PUBSUB_DATABASE_URL= \
DB_PATH=app-local-seed.db \
ALLOW_EXPO_GO_APPLE_AUTH=true \
./iniciar_todo.sh --seed --backend-only

## Levantar expo
cd mobile

IP_MAC="$(ipconfig getifaddr en0)"
EXPO_PUBLIC_API_BASE_URL="http://${IP_MAC}:8102/mobile" npx expo start --go --lan --port 9000 --clear

### Verificar TypeScript

```bash
cd mobile
npx tsc --noEmit
```

### Ejecutar pruebas móviles

```bash
cd mobile
npm test -- --runInBand
```

### Ejecutar pruebas del backend

```bash
cd backend
source .venv/bin/activate
pytest
```

### Comprobar el estado de la API

```bash
curl -i http://127.0.0.1:8102/mobile/health
```

## Documentación adicional

Para profundizar en el funcionamiento del proyecto, consultá:

- `CONFIGURACION_Y_ARRANQUE.md`: preparación, configuración y ejecución del entorno.
- `ARCHITECTURE.md`: arquitectura general.
- `CONTRIBUTING.md`: criterios para contribuir al código.
- `backend/README.md`: funcionamiento de la API.
- `mobile/README.md`: desarrollo de la aplicación móvil.
- `docs/arquitectura/`: decisiones y separación de responsabilidades.
- `docs/backend/`: persistencia, PostgreSQL, mensajería y soporte.
- `docs/mobile/`: configuración y funcionamiento móvil.
- `docs/calidad/`: calidad, auditorías y evolución técnica.

---

**Ruta Compartida** mantiene una única aplicación móvil para iOS y Android y un backend centralizado para las reglas de negocio, la seguridad y la persistencia.