<!-- Archivo: docs/backend/postgresql-supabase.md -->
# Supabase PostgreSQL

Ruta Compartida mantiene FastAPI como API privada y usa PostgreSQL administrado por Supabase como persistencia. La aplicación móvil no debe conectarse directamente a PostgreSQL ni incluir credenciales de base.

## Conectar el backend

1. Abrí el proyecto en Supabase y copiá la URI desde **Connect**.
2. Configurá `DATABASE_URL` con el **Transaction Pooler de Supabase (puerto 6543)** para las consultas normales de la API y del worker. El Session Pooler de Supabase (5432) limita los clientes simultáneos por rol/base y conviene reservarlo para conexiones que requieren estado de sesión.
3. Usá el URI exacto provisto por Supabase y exigí SSL. Ejemplo de formato, sin credenciales reales:

```dotenv
DATABASE_URL=postgresql://postgres.PROJECT_REF:CONTRASENA@HOST.pooler.supabase.com:6543/postgres?sslmode=require
```

No guardes esa URI en Git ni en el cliente móvil. Si la contraseña contiene caracteres reservados, codificalos para URL.

Cuando `DATABASE_URL` usa el puerto `6543`, Psycopg debe desactivar las sentencias preparadas automáticas porque el Transaction Pooler compartido no conserva la sesión de servidor entre transacciones. `db_postgres.py` lo configura automáticamente con `prepare_threshold=None`.

**Importante para el límite de conexiones:** no uses el Session Pooler (5432) como `DATABASE_URL` de la API y del worker. Cada proceso de la API local, cada servicio desplegado y cada worker mantienen sus propios pools; el valor `DATABASE_POOL_MAX_TOTAL` se limita dentro de un servicio/proceso y no es un presupuesto global compartido entre Render y tu Mac. Conectar todos esos procesos al Session Pooler puede agotar el cupo de clientes y producir `EMAXCONNSESSION`. `db_postgres.py` ahora rechaza explícitamente ese URI para impedir que la aplicación arranque con una configuración que ya agotó el límite de 15 clientes. Usá el Transaction Pooler (6543) para las consultas generales y reservá la conexión 5432 para `CHAT_PUBSUB_DATABASE_URL` cuando realmente necesites `LISTEN/NOTIFY`.

### Migración temporal de access tokens anteriores

Los access tokens emitidos antes de incorporar `kid=k1` no se aceptan por defecto. Si una instalación QA conserva sesiones activas emitidas por la versión anterior, se puede habilitar temporalmente `ALLOW_LEGACY_ACCESS_TOKENS=true` en `APP_ENV=qa` para que se validen con el `JWT_SECRET` heredado. La compatibilidad se limita en código a `development`, `qa` y `test`; se ignora en `production`/`prod`. Dejá la variable ausente o en `false` después de que los clientes hayan renovado la sesión. Los refresh tokens ya contemplan hashes K1 y heredados durante la rotación.

### Eventos WebSocket entre instancias

El chat conserva un hub local para entregar eventos de inmediato y puede distribuir eventos entre procesos mediante PostgreSQL `LISTEN/NOTIFY`. Para habilitar esa capacidad, configurá `CHAT_PUBSUB_DATABASE_URL` con una conexión directa o el Session Pooler de Supabase (puerto 5432). No uses el Transaction Pooler (puerto 6543): no conserva suscripciones de sesión como `LISTEN`. Por defecto, el canal compartido queda desactivado cuando no existe una conexión compatible; el chat sigue usando el hub local y el sondeo HTTP de respaldo.

Ejemplo de configuración (no incluyas credenciales reales en Git):

```dotenv
DATABASE_URL=postgresql://postgres.PROJECT_REF:CONTRASENA@HOST.pooler.supabase.com:6543/postgres?sslmode=require
CHAT_PUBSUB_DATABASE_URL=postgresql://postgres.PROJECT_REF:CONTRASENA@HOST.pooler.supabase.com:5432/postgres?sslmode=require
```

El listener mantiene una conexión de sesión dedicada por proceso y el publicador usa un pool bajo demanda de como máximo una conexión. El presupuesto de `DATABASE_POOL_MAX_TOTAL` se aplica a los workers HTTP de **un proceso/servicio**, no incluye el worker de tareas, el pool de chat ni otras réplicas o servicios. Contabilizá cada servicio y cada réplica por separado. El valor predeterminado de `WEB_CONCURRENCY` es 1. Cuando no se declaran límites, la API usa como máximo 2 conexiones en su pool principal y 8 segundos de espera; `worker.py` limita su pool principal a 1 conexión y el publicador de chat a 1. Estos valores son por proceso, no un cupo global entre servicios o réplicas.

## Esquema, adaptadores y migraciones

La persistencia se expone mediante `compartido.persistencia`, que selecciona el adaptador SQLite local o PostgreSQL. Los esquemas y las operaciones DDL pertenecen a cada módulo de dominio. `compartido.esquema` solo coordina el orden de los esquemas propietarios; no contiene DDL de negocio.

En producción, ejecutá `python migrate.py` una sola vez como paso de despliegue antes de iniciar la API. El proceso inicializa el DDL propietario de los módulos y aplica las migraciones de datos versionadas, registradas en `migraciones_esquema`. Cada migración se ejecuta una sola vez y en la misma transacción que su registro. Las versiones actuales agregan importes enteros en centavos, normalizan timestamps históricos a ISO-8601 UTC y recalculan la fecha calendario de los viajes en la zona horaria de Córdoba. La API productiva valida que las tablas requeridas estén presentes, pero no ejecuta DDL ni re-cifrado desde los workers HTTP. Desarrollo y tests conservan inicialización automática, incluido el runner versionado.

La selección de motor está restringida por entorno: `development` y `test` pueden utilizar SQLite; `production` y `prod` fallan al iniciar si no reciben `DATABASE_URL` o `SUPABASE_DB_URL` con esquema `postgresql://` o `postgres://`. Así un despliegue productivo no puede arrancar accidentalmente sobre un archivo SQLite local.

El adaptador PostgreSQL actual mantiene compatibilidad con parte del SQL histórico de SQLite. El traductor dialectal todavía requiere simplificación y cobertura real contra PostgreSQL; esta separación de proceso no equivale todavía a adoptar Alembic ni un historial completo de migraciones versionadas. La validación definitiva debe ejecutarse contra `TEST_DATABASE_URL` o un proyecto Supabase de staging antes de promover cambios a producción.

## Semillas

El seed crea cuentas ficticias, licencias y vehículos de demo, métodos de cobro ficticios, eventos, viajes, reservas, chats, mensajes, notificaciones y una ubicación simulada. Corré `python seed_demo.py` desde `backend/`.

El seed remoto queda bloqueado por defecto. Para un proyecto Supabase desechable de desarrollo, configurá explícitamente `SEED_DEMO_ALLOW_REMOTE=true`. Nunca lo ejecutes en producción.

## Notificaciones

La bandeja de notificaciones se persiste en el backend y admite marcar elementos individuales o todos como leídos. El backend también registra tokens Expo y encola eventos de push en una outbox durable. El worker usa `EXPO_ACCESS_TOKEN` para enviar mediante Expo Push y reintenta los fallos. Sin esa credencial, la bandeja in-app sigue funcionando, pero el envío remoto no debe considerarse operativo.

### Representación temporal y evolución a timestamptz

Por compatibilidad con SQLite y con el adaptador SQL actual, los timestamps de
dominio siguen almacenados como texto ISO-8601 en UTC, con microsegundos y
sufijo `Z` (por ejemplo, `2026-11-23T15:04:05.123456Z`). Las escrituras nuevas
deben pasar por `compartido.fechas`; las migraciones normalizan las variantes
históricas antes de que las consultas comparen columnas temporales como texto.
Las fechas calendario locales, como `fecha_salida_local`, se derivan del
instante y la zona horaria del producto, nunca cortando el texto UTC.

La conversión física de columnas PostgreSQL a `TIMESTAMPTZ` queda como una
migración posterior: requiere separar DDL por motor, verificar todas las
consultas y parámetros que hoy dependen del formato textual, probar el backfill
con datos reales en staging y mantener SQLite para desarrollo. No se debe
cambiar el tipo de columna manualmente en producción ni mezclar texto con
`TIMESTAMPTZ` dentro del mismo contrato. Hasta completar ese trabajo, el
contrato canónico ISO-8601 UTC es obligatorio.
