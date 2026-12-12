<!-- Archivo: docs/arquitectura/arquitectura-y-patrones.md -->
# Arquitectura y patrones de diseño — Ruta Compartida

Esta guía explica **qué responsabilidad tiene cada capa, qué patrón se usa, qué problema resuelve y qué deuda queda pendiente**. Los patrones no se agregan por moda: cada uno debe reducir acoplamiento, clarificar una transición o hacer que una regla sea comprobable.

## 1. Mapa de arquitectura

La app móvil usa una arquitectura por capas inspirada en **Clean Architecture** y **Hexagonal Architecture (Ports and Adapters)**:

```text
Presentación (screens, components, navigation)
        │ usa
Hooks / estado de presentación
        │ invocan
Casos de uso (domain/usecases)
        │ dependen de contratos
Puertos de dominio (domain/repositories, domain/services)
        ▲ implementados por
Adaptadores de datos (data/repositories, data/mappers)
        │ consultan
Gateways / fuentes remotas (data/datasources)
        │ HTTP autenticado
API FastAPI (/mobile/*)
        │
Servicios y persistencia del backend
```

La regla de dependencia es **hacia adentro**: el dominio no importa React Native, componentes visuales, HTTP, SQLite ni SDKs de plataforma. La capa de presentación puede conocer casos de uso; la infraestructura implementa los contratos que el dominio define.

`mobile/src/di/container.ts` es el **Composition Root**: instancia las implementaciones concretas y las conecta con los casos de uso. Esa composición no debería dispersarse por las pantallas.

El backend se conserva como **monolito modular**: una sola aplicación FastAPI, separada progresivamente por responsabilidades. No se afirma que ya sea microservicios ni que todos sus módulos estén desacoplados; `backend/viajes.py` sigue concentrando mucha lógica y requiere una migración incremental protegida por pruebas.

## 2. SOLID aplicado

| Principio | Significado práctico | Aplicación |
| --- | --- | --- |
| **S — Single Responsibility** | Un módulo debería tener un motivo principal para cambiar. | El mapper convierte DTO; el repositorio obtiene y coordina datos; la pantalla representa el flujo. |
| **O — Open/Closed** | Extender una variación no debería obligar a reescribir el núcleo existente. | Agregar un criterio de ordenamiento mediante una estrategia, no agregando condicionales por todas las pantallas. |
| **L — Liskov Substitution** | Una implementación intercambiable debe respetar el contrato de la abstracción. | Los repositorios real y de prueba deben devolver entidades y cumplir la semántica definida por `RideRepository`. |
| **I — Interface Segregation** | Es preferible un contrato pequeño y específico a uno enorme. | `FuenteLecturaViajes` declara solo lectura de viajes y eventos para esa implementación. |
| **D — Dependency Inversion** | Las reglas de alto nivel dependen de contratos, no de infraestructura concreta. | `RideRepository` vive en el dominio; `RideRepositoryImpl` adapta la API a ese contrato. |

SOLID no obliga a crear una clase o interfaz para cada función. Si una abstracción no permite probar, sustituir o evolucionar algo real, probablemente sea complejidad innecesaria.

## 3. Patrones presentes y responsabilidad concreta

### Repository — acceso al dominio sin exponer la persistencia

- **Contrato:** `mobile/src/domain/repositories/RideRepository.ts`.
- **Adaptador concreto:** `mobile/src/data/repositories/RideRepositoryImpl.ts`.
- **Problema que resuelve:** los casos de uso solicitan viajes sin conocer la clase HTTP, la estructura JSON o la estrategia de persistencia.
- **Prueba útil:** un repositorio falso permite verificar reglas del caso de uso sin red.

### Adapter + Mapper — frontera entre DTO y entidad

- **Mapper:** `mobile/src/data/mappers/RideMapper.ts`.
- **Fuente remota:** `mobile/src/data/datasources/ViajesApi.ts`.
- **Problema que resuelve:** normalizar fechas, pagos, asientos y metadatos en un único lugar y evitar que la forma del backend se filtre a toda la UI.
- **Criterio:** agregar un campo a la API no debería requerir editar todas las pantallas.

### Strategy — cambiar un algoritmo sin cambiar su consumidor

- **Implementación:** `mobile/src/domain/services/strategies/OrdenamientoViajes.ts`.
- **Estrategias actuales:** salida, precio y valoración.
- **Problema que resuelve:** el componente elige un criterio sin conocer la implementación del algoritmo.
- **Regla:** ordenar produce una copia y no muta el array recibido; los desempates deben ser deterministas.

### State / Reducer — representar estados mutuamente excluyentes

- **Estado de carga:** `mobile/src/presentation/state/EstadoCargaViajes.ts`, consumido por `mobile/src/presentation/hooks/useRides.ts`. Evita combinaciones imposibles de `loading/error/success` y conserva los viajes previos durante una recarga.
- **Estado de la hoja de reserva:** `mobile/src/presentation/state/EstadoReservaViaje.ts`, integrado en `mobile/src/presentation/screens/PantallaInicio.tsx`. Modela `cerrada`, `seleccion`, `enviando` y `error` como estados excluyentes. La transición a `enviando` impide un segundo envío y bloquea el cierre del modal; ante un fallo, el reducer conserva el mensaje y puede reconciliar los asientos que el servidor informa como ocupados.
- **Pruebas:** `mobile/__tests__/EstadoReservaViaje.test.ts` verifica la apertura, el bloqueo durante el envío, la recuperación de errores, la reconciliación de asientos y la confirmación.
- **Límite actual:** esta máquina representa el estado de presentación de la solicitud, no reemplaza el estado autoritativo del backend. La lógica de cobro y los estados persistidos de la reserva continúan siendo responsabilidad de la API.

### Dependency Injection + Composition Root

- **Implementación:** `mobile/src/di/container.ts`.
- **Problema que resuelve:** centraliza la creación de dependencias y facilita sustituir adaptadores para pruebas.
- **Regla:** las pantallas no deben instanciar directamente clientes HTTP o repositorios concretos.

### Discriminated Union — navegación tipada

- **Tipos:** `mobile/src/presentation/navigation/TiposNavegacion.ts`.
- **Renderizado:** `mobile/src/presentation/navigation/SubpantallaActiva.tsx`.
- **Problema que resuelve:** el campo `tipo` determina los datos válidos de cada subpantalla y TypeScript permite verificar el caso exhaustivo mediante `never`.
- **Patrón relacionado:** State tipado para la selección de pantalla, no una máquina de estados de negocio completa.

### Monolito modular + routers

- **Composición:** `backend/app.py` y `backend/modulos/enrutamiento.py`.
- **Reglas y endpoints de viajes:** actualmente gran parte reside en `backend/viajes.py`.
- **Objetivo:** separar router, servicio de aplicación, reglas de negocio y repositorio sin cambiar contratos HTTP. La extracción debe hacerse por endpoints relacionados y con pruebas de regresión, no mediante una reescritura total.

## 4. Diseño de UI/UX y Design System

- **Design tokens:** colores semánticos, tipografía, espacio, radios y movimiento en `mobile/src/core/theme/theme.ts` y módulos asociados. Los componentes deben consumir esos tokens, no definir paletas locales independientes.
- **Jerarquía visual:** ruta y horario identifican el viaje; conductor y valoración aportan confianza; disponibilidad y precio permiten decidir; la acción principal debe tener prioridad visible.
- **Affordance (significancia de uso):** un control debe parecer accionable y su estado activo debe ser inequívoco.
- **Feedback de sistema:** mostrar carga, éxito, error, vacío y falta de conexión con mensajes accionables y sin aparentar datos reales cuando son ficticios.
- **Progressive disclosure:** revelar los controles secundarios cuando son relevantes; evitar saturar la pantalla de inicio.
- **Accesibilidad:** contraste suficiente, etiquetas accesibles, objetivos táctiles amplios y soporte para reducción de movimiento.
- **Consistencia:** componentes como tarjetas, botones, chips y hojas inferiores deben compartir escala visual, espaciado y comportamiento.
- **Motion design:** las animaciones comunican causalidad y estado; deben ser cancelables o reducidas cuando el dispositivo pide menos movimiento, y nunca bloquear la interacción.

## 5. Convención de comentarios por archivo

Todo archivo editable de código debe empezar con comentarios que indiquen:

1. **Ruta relativa** dentro del repositorio.
2. **Responsabilidad:** qué hace y qué no hace el módulo.
3. **Diseño de sistemas:** patrón o concepto usado y el problema que resuelve.
4. **Principio SOLID relacionado**, solo cuando corresponde.

Los comentarios locales se reservan para decisiones no obvias, transiciones, invariantes y fallas alternativas. No conviene narrar literalmente cada línea: ese tipo de comentario queda obsoleto rápido.

**No insertar comentarios en JSON estricto** (`package.json`, `app.json`, `tsconfig.json`, `Contents.json`, etc.) ni alterar lockfiles o artefactos binarios. En esos casos, documentar la función en esta guía evita romper parsers o reproducibilidad de dependencias. Los encabezados deben conservar el shebang de scripts y la declaración XML cuando existan.

## 6. Secuencia de refactorización segura

1. Tomar una línea base: TypeScript, ESLint, pruebas unitarias y pruebas de API.
2. Extraer las responsabilidades de pantallas grandes sin cambiar comportamiento.
3. Modelar la reserva como máquina de estados: selección → validación → envío → pendiente/confirmada → error/cancelación.
4. Definir estrategias solo para variaciones reales (orden, filtrado o política), con contrato y pruebas.
5. Dividir `backend/viajes.py` por casos de uso y servicios manteniendo rutas y respuestas.
6. Unificar UI mediante componentes y design tokens; validar en iOS primero y Android después.
7. Revisar diff y ejecutar validaciones después de cada bloque.

**Criterio de aceptación:** cada patrón tiene una responsabilidad concreta, las reglas se prueban sin UI/red cuando es posible, y los flujos funcionales actuales no cambian salvo que exista una decisión explícita y cubierta por pruebas.
