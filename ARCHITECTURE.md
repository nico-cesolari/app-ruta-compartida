<!-- Archivo: ARCHITECTURE.md -->
# Arquitectura de Ruta Compartida

Este documento describe la arquitectura que está implementada en el repositorio. Es la referencia de límites entre módulos y procesos; las decisiones detalladas de cada área se mantienen en la documentación del módulo correspondiente.

## 1. Vista del sistema

Ruta Compartida es una aplicación móvil y web respaldada por una API de negocio única:

- **Móvil:** React Native + Expo para iOS y Android.
- **Web:** React + TypeScript para el portal de usuarios y el panel administrativo.
- **Backend:** FastAPI/Python organizado como monolito modular.
- **Persistencia:** SQLite en desarrollo local y PostgreSQL/Supabase en los despliegues que usan PostgreSQL.
- **Procesos auxiliares:** migraciones y workers separados del proceso HTTP.

La aplicación móvil y el portal web utilizan los mismos contratos y reglas del backend. No existe un segundo backend de negocio exclusivo para la web.

### Límites de los clientes

- **Móvil:** las capacidades nuevas se implementan dentro de `mobile/src/modules/<capacidad>/`, con `domain`, `application`, `data` y `presentation` según corresponda. Cada módulo publica su contrato desde `index.ts`; `mobile/src/di/container.ts` es la única raíz de composición.
- **Web:** páginas y componentes presentan los flujos; los adaptadores de `web/src/api/` centralizan transporte, autenticación y manejo de sesión. No acceden a persistencia ni replican políticas de negocio.
- Ambos clientes pueden adaptar estados de carga, errores y navegación, pero la autorización, las transiciones, la validación definitiva y la consistencia de datos pertenecen al backend.
- Un adaptador HTTP de cliente no es un servicio de negocio independiente: las operaciones siguen llegando a la misma API FastAPI y al módulo dueño de cada capacidad.

## 2. Backend: monolito modular

La API se compone desde `backend/app.py`. Cada módulo encapsula una capacidad del negocio y se organiza, según su complejidad, en:

1. **Rutas/adaptadores:** reciben HTTP, validan el contrato de entrada y traducen errores del caso de uso a respuestas HTTP.
2. **Casos de uso:** aplican reglas, coordinan operaciones y autorizaciones.
3. **Persistencia:** concentran las consultas y escrituras de las tablas que pertenecen al módulo.
4. **Modelos y políticas:** expresan datos, estados y decisiones puras del dominio.
5. **API pública del módulo:** expone las operaciones que otros módulos pueden consumir.

Los módulos principales son:

| Módulo | Responsabilidad |
| --- | --- |
| `identidad` | autenticación, sesiones, perfiles, credenciales y roles |
| `viajes` | publicación, búsqueda, reservas, eventos, seguimiento y cobros de viaje |
| `mensajeria` | conversaciones, mensajes, adjuntos y ubicación compartida |
| `social` | amistades, invitaciones y bloqueos |
| `pagos` | métodos de pago, paquetes, checkout, ledger y reintegros |
| `notificaciones` | bandeja, push y outbox |
| `soporte` | tickets, administración, moderación, auditoría y diagnóstico del panel |
| `historial` | cronología e historial de actividad |
| `observabilidad` | salud, métricas y diagnóstico operativo |

### Reglas de dependencia

- Un módulo consume otro módulo por su API pública, no importando su persistencia privada ni ejecutando SQL sobre tablas ajenas.
- La infraestructura transversal (conexiones, bloqueos, migraciones, dinero, fechas y adaptadores compartidos) vive en `backend/compartido/`.
- Las fachadas históricas de la raíz del backend se mantienen solo por compatibilidad. Las funcionalidades nuevas pertenecen al módulo dueño.
- No se crean microservicios por módulo: la separación es interna al mismo despliegue FastAPI.

## 3. Flujo de una operación

El flujo normal de una operación de negocio es:

```text
App móvil / portal web
        |
        v
FastAPI: router del módulo
        |
        v
Caso de uso + autorización + política del dominio
        |
        v
Repositorio del módulo
        |
        v
SQLite / PostgreSQL
```

Los adaptadores HTTP no deben duplicar las reglas del dominio. Un caso de uso debe validar la identidad y los permisos antes de operar sobre recursos protegidos. Las escrituras relacionadas (por ejemplo, cambio de estado, historial y auditoría funcional) deben compartir una transacción siempre que su consistencia dependa de ella.

## 4. Persistencia y migraciones

La capa compartida mantiene los adaptadores SQLite y PostgreSQL. La compatibilidad entre motores se verifica con pruebas de integración; las consultas nuevas deben evitar depender accidentalmente de funciones exclusivas de un solo motor.

En producción:

1. `python migrate.py` ejecuta las migraciones antes de iniciar los procesos HTTP.
2. Docker Compose realiza ese paso en el servicio `migraciones`.
3. La API comprueba que el esquema necesario esté preparado; no debe ejecutar DDL ni backfills durante el tráfico HTTP productivo.

Las migraciones versionadas registran su aplicación en `migraciones_esquema`. Deben ser repetibles de forma segura, preservar los datos existentes y separar los cambios de esquema de los procesos de negocio. Desarrollo y tests conservan el bootstrap automático para facilitar la ejecución local.

## 5. Procesos y tiempo real

La API HTTP se ejecuta como un único servicio FastAPI y puede usar varios workers de Gunicorn. Las tareas periódicas y la entrega durable de notificaciones se ejecutan en el proceso independiente `backend/worker.py`; no deben depender de que una petición HTTP permanezca abierta.

El chat dispone de publicación compartida entre workers mediante PostgreSQL cuando se configura `CHAT_PUBSUB_DATABASE_URL` con una conexión directa o de sesión. Esa capacidad es específica del canal de chat: no debe asumirse que cualquier evento del sistema ya está distribuido por ese bus.

Los procesos auxiliares deben tener límites explícitos de concurrencia, reintentos, retención y tiempo de espera. La API no debe iniciar un segundo consumidor de outbox por worker.

## 6. Seguridad y privacidad

- Identidad es propietaria de la autenticación, la validación de sesiones y los roles de usuario.
- Los permisos se verifican en el backend en cada operación protegida; ocultar un botón en el cliente no equivale a autorizar.
- Los correos se protegen en persistencia y las búsquedas sensibles utilizan los mecanismos de huella configurados por Identidad.
- Las claves de firma, cifrado y HMAC son independientes por propósito en producción y se administran fuera del repositorio.
- Los datos de documentos, medios privados, pagos y ubicación requieren autorización del módulo propietario antes de presentarse o firmarse.
- La auditoría HTTP conserva metadatos operativos (método, ruta normalizada y estado), no cuerpos completos de solicitudes ni secretos.

## 7. Calidad y evolución

Las validaciones principales del backend incluyen:

```bash
cd backend
python -m pytest -q
ruff check .
lint-imports
```

La suite combina pruebas unitarias, contratos, propiedades, importación de módulos e integración contra SQLite y PostgreSQL. El workflow de GitHub Actions es la verificación de CI; un cambio no se considera validado solo por haber agregado una prueba.

Para modificar un contrato público, una política de autorización, un estado persistido o una estructura de datos:

1. Localizar el módulo dueño y su API pública.
2. Agregar una prueba de regresión que describa el comportamiento esperado.
3. Implementar el cambio dentro del módulo, sin ampliar dependencias entre módulos.
4. Crear una migración aditiva y reversible cuando corresponda.
5. Ejecutar las pruebas del módulo, la suite relevante y las comprobaciones de arquitectura.
6. Actualizar la guía del módulo y esta vista general cuando cambien sus responsabilidades.

## Documentación relacionada

- [README del backend](backend/README.md)
- [Guía técnica del módulo Soporte](backend/modulos/soporte/README.md)
- [Índice de documentación](docs/README.md)
