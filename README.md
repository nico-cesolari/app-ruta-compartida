<!-- Archivo: README.md -->
# Ruta Compartida

**Una plataforma de viajes compartidos para conectar personas que van hacia el mismo destino.**

Ruta Compartida es un proyecto de movilidad colaborativa pensado para Argentina. Permite que los conductores publiquen viajes con sus asientos disponibles y que los pasajeros encuentren opciones, envíen solicitudes de reserva y coordinen el recorrido desde una misma aplicación.

El repositorio reúne la aplicación móvil para iOS y Android, una API centralizada, una web pública, un dashboard administrativo independiente y las herramientas necesarias para desarrollar y probar el sistema.

<p align="center">
  <strong>Aplicación móvil · API · Web · Comunicación · Reservas · Seguimiento</strong>
</p>

## ¿Qué problema busca resolver?

En muchos recorridos entre ciudades hay vehículos con asientos libres y personas que necesitan trasladarse hacia la misma zona. Ruta Compartida busca facilitar ese encuentro y organizar el viaje en un espacio común: publicación, búsqueda, reserva, coordinación y seguimiento.

La plataforma contempla dos roles principales:

- **Pasajero:** busca viajes, consulta sus condiciones, selecciona asientos y solicita una reserva.
- **Conductor:** registra sus vehículos, publica viajes y gestiona las solicitudes recibidas.

Una misma cuenta puede trabajar con los roles habilitados para ella.

## Funcionalidades principales

### Viajes y reservas

- Publicación de viajes por parte de conductores.
- Búsqueda de viajes por origen, destino, fecha y disponibilidad.
- Consulta de información del conductor, vehículo, recorrido, precio y condiciones.
- Distribución visual de los asientos según el vehículo.
- Selección de uno o varios asientos al solicitar una reserva.
- Gestión de solicitudes con estados pendiente, aceptada, rechazada y cancelada.
- Historial de reservas y viajes.
- Asociación de viajes con eventos y actividades.

### Comunicación y coordinación

- Mensajería entre pasajeros y conductores.
- Conversaciones asociadas a un viaje.
- Envío de archivos y contenido multimedia.
- Ubicación compartida y seguimiento del viaje desde el mapa.
- Notificaciones dentro de la aplicación y soporte para notificaciones push.
- Funciones sociales para conectar con otros usuarios.

### Vehículos, perfiles y seguridad

- Perfil personal y selección de roles.
- Registro y administración de vehículos.
- Información de identidad y validaciones asociadas al rol conductor.
- Controles de acceso y autorización en la API.
- Protección de medios privados y datos de autenticación.

### Servicios complementarios

- Solicitudes de envío de paquetes y gestión de paquetes recibidos.
- Integración de cobros por QR dinámico con Mercado Pago.
- Métodos de pago y cobro.
- Centro de soporte y tickets.
- Web pública para la comunidad y dashboard administrativo desplegable por separado.

> **Importante sobre las integraciones:** algunas funciones necesitan credenciales y configuración externa. Los cobros reales por Mercado Pago, OAuth de Google/Apple, mapas y notificaciones push no se activan únicamente por levantar Docker. Se detallan sus requisitos en la documentación técnica.

## Recorrido sugerido para presentar el proyecto

El entorno de demostración carga datos ficticios para mostrar los flujos sin tener que crear todos los registros manualmente.

1. Ingresar con una cuenta de conductor y revisar su perfil y vehículo.
2. Consultar los viajes publicados y mostrar sus recorridos, fechas, precios y asientos disponibles.
3. Cambiar a una cuenta de pasajero y buscar un viaje.
4. Seleccionar asientos y enviar una solicitud de reserva.
5. Volver a la cuenta del conductor y revisar la solicitud recibida.
6. Mostrar la gestión de la reserva y los estados posibles.
7. Abrir la conversación asociada al viaje y recorrer las funciones de coordinación.
8. Mostrar el mapa, las notificaciones, los eventos y el módulo de paquetes.

El seed también incorpora reservas en distintos estados, perfiles, amistades, conversaciones, notificaciones y una posición GPS inicial simulada. Los datos son de desarrollo: no representan personas, viajes ni pagos reales.

## Arquitectura

El backend utiliza un **monolito modular**: hay una sola API de negocio FastAPI, pero sus dominios se encuentran separados en módulos con responsabilidades definidas. Esto permite mantener una única unidad de despliegue sin mezclar las reglas de cada área.

~~~mermaid
flowchart TB
    M["Aplicación móvil<br/>React Native + Expo"]
    W["Aplicación web<br/>React + TypeScript"]
    API["API central<br/>FastAPI · monolito modular"]
    DB[("Persistencia<br/>SQLite / PostgreSQL")]
    WORKER["Worker<br/>notificaciones y tareas de fondo"]
    EXT["Servicios externos<br/>Mercado Pago · Google · Apple · Supabase"]

    M -->|"API /mobile/*"| API
    W -->|"API HTTP"| API
    API <--> DB
    WORKER <--> DB
    API <--> EXT
~~~

### Módulos principales del backend

- **Identidad:** autenticación, sesiones, perfiles y roles.
- **Viajes:** publicación, búsqueda, reservas, eventos y seguimiento.
- **Mensajería:** conversaciones, mensajes, adjuntos y ubicación.
- **Social:** amistades, invitaciones y bloqueos.
- **Pagos:** métodos de pago, cobros, paquetes y checkout.
- **Notificaciones:** bandeja, push y procesamiento de entregas.
- **Soporte:** reclamos y administración.
- **Historial:** actividad y cronología.
- **Observabilidad:** salud, seguridad y diagnóstico.

Los procesos HTTP y el worker se ejecutan por separado. Las migraciones se aplican antes de iniciar la API.

## Tecnologías

| Área | Tecnologías |
|---|---|
| Aplicación móvil | React Native, Expo, TypeScript |
| Navegación y experiencia móvil | Componentes nativos, React Native Maps, Reanimated, SVG |
| Backend | Python, FastAPI, Pydantic |
| Persistencia | SQLite para desarrollo; PostgreSQL/Supabase como alternativa configurada |
| Aplicación web | React, TypeScript, Vite |
| Comunicación y tareas | API HTTP, mensajería en tiempo real, worker y outbox |
| Infraestructura local | Docker y Docker Compose |
| Calidad | Pytest, Ruff, Jest, ESLint, TypeScript y pre-commit |

## Estructura del repositorio

~~~text
ruta-compartida/
├── backend/
│   ├── modulos/
│   │   ├── identidad/
│   │   ├── viajes/
│   │   ├── mensajeria/
│   │   ├── social/
│   │   ├── pagos/
│   │   ├── notificaciones/
│   │   ├── soporte/
│   │   ├── historial/
│   │   └── observabilidad/
│   ├── compartido/
│   ├── app.py
│   ├── migrate.py
│   └── worker.py
├── mobile/
│   ├── src/
│   │   ├── modules/
│   │   ├── presentation/
│   │   ├── data/
│   │   └── domain/
│   ├── ios/
│   └── android/
├── web/
├── docs/
├── docker-compose.yml
├── preparar_entorno.sh
└── iniciar_todo.sh
~~~

- **backend/** contiene la API, reglas de negocio, persistencia, migraciones, procesos de fondo y pruebas.
- **mobile/** contiene una única aplicación Expo/React Native que comparte el código entre iOS y Android.
- **web/** contiene la aplicación React pública; su entrada no carga el código del dashboard.\n- **Dashboard administrativo:** tiene entrada y compilación propias (`web/dashboard/`, `web/src/dashboard-main.tsx` y `web/vite.dashboard.config.ts`). Se genera como `web/dist-dashboard` y se aloja en un origen distinto del sitio público.
- **docs/** reúne la documentación funcional, técnica y operativa.

## Web pública y dashboard administrativo

Son dos aplicaciones web independientes, aunque comparten el paquete de dependencias y algunos componentes visuales:

- La web pública se compila con `npm run build` y genera `web/dist`.
- El dashboard se compila con `npm run build:dashboard` y genera `web/dist-dashboard`.
- Deben publicarse en **orígenes distintos** (dominios o subdominios diferentes). No se debe montar el dashboard como una ruta dentro del sitio público.
- La entrada pública no importa ni descarga el código de administración. El dashboard no incluye la landing pública.
- La ruta administrativa se configura únicamente en el entorno de compilación del dashboard. Generá una ruta aleatoria con `openssl rand -hex 32` y guardala en `web/.env.dashboard.local`; no la agregues al repositorio.
- No hay enlaces de navegación entre ambas aplicaciones: la web pública no ofrece acceso al dashboard y el dashboard no ofrece un enlace de regreso al sitio público. Tampoco se debe publicar el panel como una ruta dentro del dominio público.
- El dashboard envía directivas `noindex` y exige su ruta privada configurada, además del login administrativo con contraseña y MFA. La ruta opaca solo reduce el descubrimiento casual: **no es una contraseña ni un secreto** (queda incorporada al JavaScript del dashboard). No reemplaza el control de acceso. Antes de exponerlo en Internet, protegé el dominio completo con una barrera externa (por ejemplo, Cloudflare Access con una lista de emails autorizados).
- En producción, el hosting de cada web debe reenviar `/mobile/*` a la API HTTPS. Configurá CORS con los dos orígenes exactos, sin comodines.

Compilación local:

```bash
cd web
npm ci
npm run build
RUTA_DASHBOARD="$(openssl rand -hex 32)"
cat > .env.dashboard.local <<EOF
VITE_DASHBOARD_ACCESS_PATH=/$RUTA_DASHBOARD
VITE_API_PROXY_TARGET=http://api:8102
EOF
npm run build:dashboard
```

El archivo `.env.dashboard.local` es local y está ignorado por Git. No compartas su ruta ni credenciales de acceso fuera del equipo autorizado.

## Trabajo con colaboradores

El entorno común de QA y la guía de acceso seguro están documentados en:

- [Base compartida de desarrollo y QA](docs/operaciones/base-compartida-desarrollo.md)
- [Seguridad para colaboradores](docs/SEGURIDAD-COLABORADORES.md)

Los colaboradores trabajan desde sus equipos y consumen una única API central por HTTPS. No necesitan ni reciben credenciales PostgreSQL ni acceso al Docker Engine del servidor.
## Cómo ejecutar el proyecto

### Requisitos

- Git.
- Docker Desktop instalado y en ejecución.
- Expo Go instalado en el teléfono para probar la aplicación móvil.
- Para probar en un teléfono físico, la computadora y el teléfono deben estar conectados a la misma red Wi-Fi.

El flujo Docker no necesita instalar Node.js ni Python en la computadora anfitriona. Node.js 22 se utiliza para trabajar o compilar el frontend fuera de Docker.

### 1. Obtener el repositorio

```bash
git clone https://github.com/nico-cesolari/ruta-compartida-para-migrar.git
cd ruta-compartida-para-migrar
```

### 2. Preparar el entorno

```bash
./preparar_entorno.sh
```

El script crea el archivo local `.env` a partir de `.env.docker.example` cuando todavía no existe, genera el secreto local de desarrollo y valida/prepara los servicios.

### 3. Configurar las variables de entorno

Antes de iniciar el proyecto, cada desarrollador debe configurar su propio archivo `.env`, ya que algunos valores dependen de la computadora y de la red local desde donde se ejecuta la aplicación.

Abrí el archivo `.env`:

```bash
nano .env
```

Configurá, como mínimo, las siguientes variables:

```env
# IP local de la computadora en la red Wi-Fi
MOBILE_METRO_HOST=192.168.x.x 

# Dirección de la API accesible desde el teléfono
EXPO_PUBLIC_API_BASE_URL=http://192.168.x.x:8102/mobile
```

Reemplazá `192.168.x.x` por la dirección IP local de tu computadora.

Para consultar la IP en macOS:

```bash
ipconfig getifaddr en0
```

Para consultar la IP en Windows:

```bash
ipconfig
```

En otros sistemas operativos, consultá la dirección IPv4 de la interfaz de red Wi-Fi.

**Importante:**

- No utilices `localhost` ni `127.0.0.1` en `EXPO_PUBLIC_API_BASE_URL`, porque desde el teléfono esas direcciones apuntan al propio dispositivo y no a la computadora.
- `MOBILE_METRO_HOST` y la dirección de la API deben utilizar la IP local correcta de la computadora.
- Cada integrante debe configurar estos valores según su propia red.
- El archivo `.env` contiene configuración local y posibles secretos. No debe subirse al repositorio ni compartirse públicamente.
- No reemplaces el `.env` de otro integrante por el tuyo: cada entorno debe tener su propia configuración.

Guardá los cambios antes de continuar.

### 4. Iniciar con datos de demostración

```bash
./iniciar_todo.sh --seed
```

Este comando prepara la base de datos, aplica las migraciones, carga los datos ficticios, inicia la API, el worker y la web, y levanta Metro para ejecutar la aplicación móvil con Expo Go.

Para iniciar sin datos ficticios:

```bash
./iniciar_todo.sh
```

Para cargar únicamente los datos demo sin iniciar Metro:

```bash
./iniciar_todo.sh --seed-only
```

### 5. Conectar la aplicación móvil

Al iniciar, el entorno muestra el QR de Metro.

Escanealo desde la aplicación **Expo Go** instalada en el teléfono.

El teléfono debe poder conectarse a la IP local de la computadora. Por eso, ambos dispositivos deben estar en la misma red Wi-Fi y las variables del `.env` deben estar correctamente configuradas.

Si hay varias interfaces de red o el script detecta una IP incorrecta, podés indicar manualmente la IP Wi-Fi:

```bash
MOBILE_METRO_HOST=192.168.x.x ./iniciar_todo.sh --seed
```

Reemplazá la dirección por la IP real de tu computadora.

### 6. Direcciones de acceso a los servicios

Una vez iniciado el entorno, los servicios quedan disponibles desde la computadora en las siguientes direcciones:

| Servicio | Dirección |
|---|---|
| Aplicación web | http://localhost:5173 |
| Portal de usuarios | http://localhost:5173/portal |
| API — salud general | http://localhost:8102/health |
| API móvil — salud | http://localhost:8102/mobile/health |
| Documentación OpenAPI (desarrollo/test) | http://localhost:8102/docs |
| Metro / Expo | http://localhost:9000 |

**Acceso desde el teléfono:** para que la aplicación móvil pueda comunicarse con la API, debe utilizarse la IP local de la computadora en lugar de `localhost`.

Esta dirección se configura en `.env` mediante `EXPO_PUBLIC_API_BASE_URL`, utilizando el puerto `8102` y la ruta `/mobile`.

## Cuentas para la demostración

Después de ejecutar el seed, se pueden utilizar estas cuentas locales:

| Rol | Usuario | Contraseña |
|---|---|---|
| Conductor | conductor@rutacompartida.demo | RutaDemo2026! |
| Conductora | conductora@rutacompartida.demo | RutaDemo2026! |
| Pasajero | pasajero@rutacompartida.demo | RutaDemo2026! |
| Pasajera 2 | pasajero2@rutacompartida.demo | RutaDemo2026! |

También se generan cuentas adicionales para probar escenarios de mascotas, bebés, vehículos, reservas y otros recorridos.

**Estas credenciales son exclusivamente para desarrollo local.** No deben reutilizarse en producción ni en servicios reales. El seed está bloqueado en producción y requiere autorización explícita para cualquier base remota.

## Validaciones y pruebas

### Backend

Desde la raíz del repositorio:

~~~bash
docker compose ps
docker compose logs -f api
docker compose logs -f worker
~~~

Para ejecutar pruebas y análisis localmente:

~~~bash
cd backend
python -m pytest -q
ruff check .
~~~

### Aplicación móvil

Desde la raíz:

~~~bash
docker compose --profile mobile run --rm expo-dev-client npm run typecheck
docker compose --profile mobile run --rm expo-dev-client npm run lint
docker compose --profile mobile run --rm expo-dev-client npm test
docker compose --profile mobile run --rm expo-dev-client npx expo-doctor
~~~

### Aplicación web

~~~bash
docker compose run --rm web npm run typecheck
docker compose run --rm web npm run build
~~~

Para detener los servicios:

~~~bash
docker compose --profile mobile down
~~~

Los datos locales permanecen en los volúmenes Docker. Para eliminar también la persistencia (operación destructiva):

~~~bash
docker compose --profile mobile down --volumes
~~~

## Configuración de integraciones

Las variables de entorno se documentan en .env.docker.example. No agregues credenciales reales al repositorio.

- **Google y Apple:** requieren configurar los clientes OAuth y generar un Development Client/build nativo compatible.
- **Google Maps:** Android requiere una clave de Maps SDK para Android.
- **Ubicación:** requiere permisos del dispositivo y configuración nativa correspondiente.
- **Notificaciones push:** requieren configurar el proyecto y las credenciales de Expo correspondientes.
- **Mercado Pago:** los cobros reales requieren credenciales de aplicación, OAuth, clave de cifrado, URL pública de webhook y secreto de firma.
- **PostgreSQL/Supabase:** se configura mediante DATABASE_URL o SUPABASE_DB_URL. Sin esas variables, el entorno local usa SQLite.

En producción y staging puede estar activo el modo piloto, que limita las operaciones de negocio por seguridad. La demo funcional con viajes y reservas ficticias debe ejecutarse en un entorno local de desarrollo.

## Documentación del proyecto

La documentación completa está organizada por tema:

- [Índice de documentación](docs/README.md)
- [Migración a un repositorio nuevo](docs/operaciones/migrar-a-repositorio-nuevo.md)
- [Especificación funcional y técnica](docs/producto/especificacion-funcional-y-tecnica.md)
- [Arquitectura general](ARCHITECTURE.md)
- [Arquitectura móvil](docs/arquitectura/arquitectura-movil.md)
- [Arquitectura modular del backend](docs/backend/arquitectura-modular.md)
- [Guía para ejecutar y probar](docs/operaciones/ejecutar-y-probar.md)
- [Datos de demostración](docs/backend/datos-de-demostracion.md)
- [Seguimiento de viajes](docs/operaciones/seguimiento-de-viajes.md)
- [Cobros QR con Mercado Pago](docs/pagos-qr-mercadopago.md)
- [Autenticación Google en Android e iOS](docs/mobile/autenticacion-google-android-ios.md)
- [Notificaciones push](docs/mobile/notificaciones-push.md)
- [Panel de soporte](docs/backend/panel-de-soporte.md)

## Estado y alcance

Ruta Compartida se encuentra en desarrollo y evolución continua. El repositorio incluye la aplicación móvil, la API modular, el cliente web, pruebas automatizadas y documentación. La disponibilidad de algunas integraciones depende de la configuración de cada entorno; por eso, la demo local utiliza datos ficticios y no procesa cobros reales.

Para contribuir, trabajá sobre una rama, agregá o actualizá pruebas cuando corresponda y mantené sincronizada la documentación con los cambios funcionales y técnicos.
