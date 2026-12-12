<!-- Archivo: docs/arquitectura/arquitectura-movil.md -->
# Arquitectura de Ruta Compartida

Ruta Compartida es una aplicación móvil con un backend desplegado como **monolito modular**. La interfaz, navegación, dominio y datos móviles se comparten entre iOS y Android; el backend corre como una única aplicación FastAPI, dentro de un único servicio Docker.

## Estructura móvil

El cliente adopta una organización **feature-first dentro del monolito**. Cada capacidad de negocio se agrupa en un módulo vertical; `core` y los componentes de diseño son capacidades compartidas, no módulos de negocio.

```text
mobile/src/
├── modules/
│   ├── viajes/
│   │   ├── domain/
│   │   ├── application/
│   │   ├── data/
│   │   ├── presentation/
│   │   └── index.ts
│   ├── reservas/
│   │   ├── domain/       # solicitud, pasajeros y puerto del repositorio
│   │   ├── application/  # reducer y caso de uso para solicitar
│   │   ├── data/         # adaptador de ViajesApi
│   │   ├── index.ts
│   │   └── README.md
│   ├── identidad/
│   │   ├── domain/       # usuario, sesión, contratos y credenciales
│   │   ├── application/  # casos de uso de acceso y sesión
│   │   ├── data/         # backend y proveedores sociales
│   │   ├── index.ts
│   │   └── README.md
│   ├── mensajeria/
│   │   ├── domain/       # tipos de conversación
│   │   ├── application/  # intérprete de eventos del socket
│   │   ├── presentation/ # transporte en tiempo real
│   │   ├── index.ts
│   │   └── README.md
│   ├── pagos/
│   │   ├── domain/       # métodos y repositorio
│   │   ├── application/  # agregar, borrar, consultar y principal
│   │   ├── data/         # adaptador de métodos de pago
│   │   ├── presentation/ # hook con servicios inyectados
│   │   ├── index.ts
│   │   └── README.md
│   └── perfil/
│       ├── domain/       # puerto de edición de perfil
│       ├── application/  # actualizar datos personales
│       ├── data/         # PUT /me y mapper
│       ├── index.ts
│       └── README.md
├── core/                   # infraestructura y utilidades neutrales
├── presentation/components # sistema visual compartido
├── di/container.ts         # raíz de composición única
└── ...
```

La migración se hace por capacidades, sin un corte masivo: **Viajes, Reservas, Identidad, Mensajería, Pagos y Perfil son los primeros módulos verticales**. Los paths anteriores permanecen como fachadas de compatibilidad mientras el resto de capacidades migra a `modules/<capacidad>`.


| Ruta | Responsabilidad |
|---|---|
| `mobile/src/core/` | Tema, errores, HTTP, almacenamiento y utilidades comunes |
| `mobile/src/domain/` | Fachadas de compatibilidad durante la migración; no agregar lógica nueva aquí |
| `mobile/src/data/` | Adaptadores aún compartidos y fachadas; las nuevas implementaciones pertenecen al módulo dueño |
| `mobile/src/di/container.ts` | Conecta contratos con implementaciones concretas |
| `mobile/src/presentation/components/` | Componentes visuales reutilizables |
| `mobile/src/presentation/screens/` | Pantallas |
| `mobile/src/presentation/hooks/` | Estado y comportamiento reutilizable |
| `mobile/src/presentation/context/` | Sesión, tema y preferencias compartidas |
| `mobile/src/presentation/navigation/` | Navegación entre pantallas |
| `mobile/` | Proyecto Expo único: dependencias, configuración, pruebas y código compartido |
| `mobile/ios/` y `mobile/android/` | Proyectos nativos específicos de cada plataforma |
| `backend/app.py` | Punto de entrada del único proceso ASGI |
| `backend/main.py` | Fachada de compatibilidad histórica; Identidad y Pagos viven en `backend/modulos/` |
| `backend/viajes.py` | Fachada histórica; Viajes y Reservas se componen desde `backend/modulos/viajes/` |
| `backend/chat_ubicaciones.py` | Fachada histórica; la implementación vive en `backend/modulos/mensajeria/` |
| `backend/db.py` y `backend/db_postgres.py` | Persistencia SQLite local o PostgreSQL/Supabase |
| `backend/modulos/` | Capacidades de negocio; `app.py` compone los routers públicos en la API única |

## Monolito modular

Los módulos comparten configuración, proceso, despliegue y persistencia. Se mantienen separados por responsabilidad para no mezclar reglas de negocio, pero **no se despliegan como microservicios ni como gateways separados**.

- La app móvil consume los endpoints bajo `/mobile/*`.
- `/mobile/health` comprueba la disponibilidad de la API móvil.
- `/health` comprueba el backend.
- El webhook firmado de Mercado Pago se recibe en `/webhooks/mercadopago` dentro del mismo proceso.
- SQLite persiste en un volumen Docker local; PostgreSQL/Supabase puede configurarse mediante variables de entorno.
- CORS se mantiene cerrado por defecto porque la app nativa no lo necesita.

## Capas móviles y dirección de dependencias

```text
presentation  →  application  →  domain
                     ▲             ▲
                     │             │
                   data ───────────┘
                     ▲
               composition root (DI)

core: capacidades neutrales compartidas; no es un módulo de negocio.
```

- **Presentation** llama a casos de uso y representa estados.
- **Domain** define reglas y contratos; no importa React, Axios, SDKs externos ni almacenamiento nativo.
- **Data** implementa contratos y adapta API/proveedores.
- **DI** conecta contratos e implementaciones.
- **Core** mantiene capacidades transversales pequeñas y neutrales.

## iOS y Android sin duplicar la aplicación

1. Implementá pantallas, reglas, peticiones y componentes comunes una sola vez en `mobile/src/`.
2. Para una diferencia específica de plataforma, usá archivos con sufijo, por ejemplo `ControlPlataforma.ios.tsx` y `ControlPlataforma.android.tsx`.
3. Mantené colores, tipografía, espaciados y componentes genéricos en el tema compartido.
4. Reservá los proyectos de plataforma para archivos nativos; el flujo de desarrollo utiliza Expo prebuild y Expo Development Client.
5. No dupliques pantallas completas cuando solo cambia un detalle específico.

## Mapa real de módulos

El backend ya tiene seis capacidades de negocio bajo `backend/modulos/`: Identidad,
Viajes, Mensajería, Social, Pagos y Notificaciones. Cada una expone su composición
pública desde `api.py`; `backend/app.py` registra los routers en una sola aplicación
FastAPI. Soporte es un módulo operativo transversal y no un servicio aparte.

En el cliente móvil, los primeros cortes verticales extraídos son:

| Módulo | Responsabilidad actual | Estado |
|---|---|---|
| `viajes` | Entidad, filtros, repositorio, caso de uso de consulta, listado y tarjetas | Flujo de búsqueda y catálogo |
| `reservas` | Contrato de solicitud, validación, envío y resultado de confirmación | Caso de uso, adaptador y reducer extraídos; formulario UI en migración |
| `identidad` | Usuario, sesión, credenciales, casos de uso, backend, Apple y Google | Núcleo de autenticación migrado |
| `mensajeria` | Tipos de conversación, intérprete WebSocket y transporte en tiempo real | Hook desacoplado; historial/adjuntos en migración |
| `pagos` | Métodos de cobro/pago, validación local, casos de uso, repositorio y hook de pantalla inyectado | Métodos de pago separados del perfil |
| `perfil` | Edición de datos personales y traducción del DTO `/me` al contrato público de Identidad | Repositorio y caso de uso migrados |

La migración móvil no está terminada. Las pantallas grandes y algunos adaptadores siguen
en rutas históricas. Esas rutas deben tratarse como fachadas de compatibilidad: el código
nuevo vive dentro de `modules/<capacidad>` y se importa desde su `index.ts`.

## Contratos entre módulos

- Un módulo expone su contrato desde `modules/<nombre>/index.ts`; otro módulo no debe importar sus interiores.
- `domain` no importa React Native, Expo, Axios, presentación, datos ni el contenedor DI.
- `application` coordina puertos del dominio; no conoce UI ni infraestructura concreta.
- `data` implementa puertos y traduce DTO; no decide navegación ni renderiza.
- `presentation` consume casos de uso y el sistema visual compartido.
- `di/container.ts` es el único composition root de la app móvil; construye las implementaciones y las inyecta.
- Las capacidades siguen corriendo en un solo proceso y un único bundle móvil. No son microfrontends ni microservicios.

La verificación local de límites es `npm run architecture:check` desde `mobile/`. La validación de tipos, lint y pruebas sigue siendo obligatoria; el chequeo arquitectónico complementa, no los reemplaza.

## Convenciones

- El código nuevo propio se nombra en español cuando corresponda: `PantallaMensajes.tsx`, `ClienteApi.ts`, `formatearFecha.ts`.
- Conservá los nombres obligatorios de las dependencias y plataformas.
- Los comentarios explican propósito, decisiones y rutas relevantes, no repiten literalmente el código.
- Antes de agregar un componente o helper, buscá si ya existe uno reutilizable.
- Cuando renombres un archivo, actualizá imports y pruebas en el mismo cambio.

## Desarrollo y validaciones

Desde la raíz:

```bash
./preparar_entorno.sh
./iniciar_todo.sh --seed
docker compose --profile mobile run --rm expo-dev-client npm run typecheck
docker compose --profile mobile run --rm expo-dev-client npm run lint
docker compose --profile mobile run --rm expo-dev-client npm test
```

`mobile/` es la raíz única del proyecto Expo. Las dependencias se instalan una sola vez desde esa carpeta (`cd mobile && npm install`) o dentro del servicio `expo-dev-client` de Docker.
