<!-- Archivo: docs/backend/panel-de-soporte.md -->
# Panel administrativo web de Ruta Compartida

La web es un **panel interno**, construido con React + TypeScript y Vite. No ofrece formulario público ni crea reclamos: las solicitudes las envían los usuarios desde la app móvil y el portal de usuarios. El panel administra la información de la misma API y la misma persistencia que utiliza la aplicación.

## Qué queda conectado

Todas estas pantallas consultan el mismo backend y la misma persistencia que consume la app móvil:

- **Inicio:** cola de atención con alertas abiertas, conductores pendientes de verificación, reportes sin revisar, tickets abiertos y reintegros pendientes.
- **Resumen técnico:** diagnóstico del entorno y la persistencia, rutas registradas y tráfico HTTP reciente. Los servicios externos distinguen credenciales configuradas de disponibilidad comprobada.
- **Usuarios:** cuentas, roles, localidad y uso de viajes/reservas.
- **Viajes y reservas:** publicaciones, conductores, pasajeros, plazas, estados y fechas.
- **Reclamos:** tickets generados desde Ayuda y soporte, con edición de estado, prioridad, respuesta y notas internas.
- **Reportes:** mensajes denunciados por los usuarios. Las ubicaciones sensibles se ocultan.
- **Actividad:** eventos funcionales y auditoría de escrituras HTTP; no se guardan cuerpos de solicitudes, contraseñas ni contenido de ubicaciones en vivo.
- **Notificaciones:** avisos almacenados por la aplicación.
- **Paquetes y señas:** envíos, estados y situación de pago.
- **Eventos y calificaciones:** registros reales de la base.
- **Licencias:** estado de verificación del conductor, sin exponer la imagen del documento.
- **Pagos:** metadatos de medios guardados; nunca muestra números completos, solo marca y últimos cuatro dígitos.
- **Alertas de seguridad y diagnóstico:** señales agregadas de tráfico y rendimiento. No son un sistema de guardia ni una prueba concluyente de intrusión.

La búsqueda global usa `GET /mobile/soporte/admin/buscar?q=...` con sesión administrativa y devuelve referencias de usuarios, viajes, reservas y tickets (ID, título, estado y tipo), sin correos ni datos documentales. Las búsquedas locales de usuarios, viajes y reservas también admiten sus identificadores.

La interfaz incluye feature flags de Vite: `VITE_ADMIN_HOME_ENABLED`, `VITE_ADMIN_GLOBAL_SEARCH_ENABLED` y `VITE_ADMIN_SECURITY_ACTIONS_ENABLED`. El backend ofrece `RUTA_COMPARTIDA_ADMIN_ALERTAS_ACCIONABLES` para desactivar las rutas nuevas de grupos y acciones sin eliminar el endpoint histórico de alertas. Ambas quedan habilitadas por defecto; al establecer una en `false`, se oculta esa capacidad y se requiere reiniciar el servicio web para que Vite recargue la configuración. No se necesita migración para activar o desactivar estas interfaces; las tablas de auditoría y correlación se crean de forma idempotente al inicializar el esquema.

El endpoint agregado `GET /mobile/soporte/admin/overview` conserva sus campos históricos y suma `reportes_mensajes_pendientes`, `conductores_esperando_verificacion` y `reintegros_sena_pendientes`. El endpoint de diagnóstico agrega `servicios` sin exponer credenciales: API y base de datos incluyen chequeo real; push, pagos y mapas indican `configurado_sin_chequeo` o `no_configurado` hasta incorporar una comprobación activa.

El panel actualiza sus consultas mientras está abierto. La auditoría de nuevas escrituras empieza desde esta versión; no puede reconstruir retrospectivamente interacciones que la aplicación no había guardado.


## Alertas de seguridad accionables

La vista nueva consulta `GET /mobile/soporte/admin/seguridad/grupos`. Agrupa eventos por tipo, huella HMAC de origen y día UTC; cada fila devuelve cantidad agregada, primera y última aparición, estado, responsable y el identificador de grupo. Las ocurrencias individuales se recuperan con `GET /mobile/soporte/admin/seguridad/ocurrencias?tipo=...&origen_hmac=...&ventana=YYYY-MM-DD`.

Las operaciones de revisión usan `PATCH /mobile/soporte/admin/seguridad/grupos` y actualizan todas las ocurrencias del grupo. Los estados admitidos son `nueva`, `en_revision`, `resuelta` y `falso_positivo`; para resolver o marcar un falso positivo se exige una nota interna. El responsable debe coincidir con una cuenta administrativa configurada. La asignación solo expone nombres y roles de las cuentas administrativas configuradas; no devuelve hashes ni secretos TOTP.

La telemetría HTTP ahora conserva en una tabla lateral el HMAC truncado (16 caracteres hexadecimales), Request ID y timestamp UTC. No registra ni expone la IP original y los logs JSON no incluyen el HMAC. Esto permite abrir `GET /mobile/soporte/admin/solicitudes?origen_hmac=...&desde=YYYY-MM-DD&hasta=YYYY-MM-DD` desde una alerta. Los registros anteriores a esta mejora no tienen una huella asociada y solo pueden encontrarse por Request ID o ruta.

El panel puede bloquear una huella HMAC con `POST /mobile/soporte/admin/seguridad/origenes/{origen_hmac}/bloquear`. `horas` admite 1 a 720 o `null` para bloqueo sin vencimiento. El middleware deniega solicitudes de ese origen con HTTP 403; excluye las rutas administrativas para evitar que el bloqueo impida al equipo corregirlo. El desbloqueo se registra por separado.

El silenciamiento temporal usa `POST /mobile/soporte/admin/seguridad/tipos/{tipo}/silenciar`, con una duración de 1 a 168 horas. Mientras dure el silencio, se siguen contando señales, pero no se generan alertas nuevas de ese tipo. No se elimina ningún evento ya registrado.

La auditoría de acciones se consulta en `GET /mobile/soporte/admin/seguridad/auditoria`; registra actor, operación, recurso, detalle ingresado por el operador y fecha UTC. La exportación de grupos está disponible en `GET /mobile/soporte/admin/seguridad/exportar.csv`. Las mutaciones requieren rol de operador o finanzas y todas las rutas requieren una sesión administrativa válida. Las huellas de origen se conservan como HMAC truncado; nunca se guarda la IP en claro.


### Reversión de esquema (solo si se abandona la Fase 2)

Los cambios de esquema son aditivos e idempotentes. Para volver a la bandeja histórica, primero establecé `RUTA_COMPARTIDA_ADMIN_ALERTAS_ACCIONABLES=false` y `VITE_ADMIN_SECURITY_ACTIONS_ENABLED=false`, reiniciá API y web y verificá que no haya operadores trabajando con la cola. La funcionalidad nueva quedará deshabilitada, pero se conserva el endpoint histórico.

Si además se decide eliminar las tablas nuevas, hacé un respaldo y ejecutá esta reversión en la base de datos. **Elimina el historial de revisiones, auditoría, silencios, bloqueos y la correlación HMAC de telemetría**; no borra las alertas históricas ni los registros HTTP base:

```sql
DROP TABLE IF EXISTS solicitudes_http_origenes;
DROP TABLE IF EXISTS origenes_bloqueados_seguridad;
DROP TABLE IF EXISTS silencios_alertas_seguridad;
DROP TABLE IF EXISTS auditoria_alertas_seguridad;
DROP TABLE IF EXISTS gestion_eventos_seguridad;
```

Las tablas se recrean al ejecutar el inicializador de esquema si el flag backend vuelve a habilitarse. No ejecutes esta limpieza para un simple rollback de código: apagar los flags preserva los datos de auditoría.

## Iniciar en desarrollo local

Desde la raíz del repositorio:

```bash
./preparar_entorno.sh
./iniciar_todo.sh --seed
```

La web queda disponible en **http://localhost:5173** y el backend en el puerto `8102`. El servicio Compose `migraciones` prepara primero el esquema; luego se inicia la API, el worker y la web.

En desarrollo, el usuario administrativo predeterminado es `admin`. `iniciar_todo.sh` genera una contraseña aleatoria si falta y la guarda localmente en `.env` bajo `SUPPORT_ADMIN_TOKEN`. Esa compatibilidad existe solo para entornos `development` y `test`; no uses esa contraseña compartida en producción ni subas `.env` a Git.

Para consultar la contraseña local ya generada, solo en tu equipo de desarrollo:

```bash
grep '^SUPPORT_ADMIN_TOKEN=' .env
```

La variable `DASHBOARD_ADMIN_USER` también es compatibilidad de desarrollo. La sesión del panel dura ocho horas y se revoca en el servidor al cerrar sesión.

## Configurar cuentas administrativas en producción

En producción el panel **no acepta** `SUPPORT_ADMIN_TOKEN` ni una contraseña compartida. Requiere cuentas individuales configuradas en `SUPPORT_ADMIN_ACCOUNTS_JSON`. Cada cuenta tiene:

- Un nombre de usuario individual.
- Una contraseña almacenada como hash Argon2id.
- Un secreto TOTP Base32 único para el segundo factor.

Generá cada cuenta con:

```bash
cd backend
python generar_credenciales_admin.py operador
```

El generador solicita una contraseña de al menos 14 caracteres y entrega `password_hash`, `totp_secret` y una URI `otpauth://` para registrar el segundo factor en una aplicación autenticadora. Copiá únicamente `usuario`, `password_hash` y `totp_secret` al arreglo JSON de `SUPPORT_ADMIN_ACCOUNTS_JSON`. Guardá el secreto completo en el gestor de secretos del despliegue; no lo subas al repositorio ni lo publiques en logs.

Cuando se carga el JSON desde un archivo `.env`, encerrá el valor completo entre comillas simples para conservar los caracteres `$` del hash Argon2id. Configurá también `ADMIN_JWT_SIGNING_KEY_K1` y las demás claves K1 independientes que exige el backend en producción. El arranque de `migraciones` falla si la configuración de cuentas administrativas no es válida o está vacía.

Las sesiones administrativas se guardan en `sesiones_admin`, se verifican contra la base en cada solicitud y se revocan al salir. Los códigos TOTP consumidos se registran para impedir que el mismo código abra varias sesiones concurrentes.

La configuración detallada de secretos está en [seguridad de autenticación](./seguridad-de-autenticacion.md) y [seguridad operativa](../operaciones/seguridad-operativa.md).

## Validación y diagnóstico

```bash
docker compose ps
docker compose logs -f migraciones
docker compose logs -f api
docker compose logs -f web
docker compose run --rm web npm run typecheck
docker compose run --rm web npm run build
```

## Seguridad antes de publicar

- Serví la API y el panel detrás de HTTPS.
- Configurá cuentas administrativas individuales con Argon2id y TOTP; no habilites la compatibilidad de token compartido en producción.
- Usá secretos K1 distintos por propósito y guardalos en un gestor de secretos.
- Restringí el acceso al panel al personal autorizado.
- Los metadatos de pago, contacto y actividad son sensibles y deben consultarse solo por usuarios administrativos autorizados.
- Los reportes muestran únicamente el contexto asociado al mensaje reportado, no toda la conversación.
- La prioridad de un reporte organiza una revisión humana; no es una declaración de culpabilidad ni ejecuta suspensiones automáticas.

La mayoría de las pantallas administrativas son de consulta. El panel puede gestionar tickets y revisar reportes; no debe cancelar viajes/reservas ni modificar datos de otros dominios mediante SQL propio.


## Fase 3 — Métricas técnicas y de negocio

La API privada GET /mobile/soporte/admin/metricas?periodo=1h|24h|7d entrega
agregados para el tablero operativo. Requiere la sesión administrativa mediante
X-Support-Admin-Token y se puede deshabilitar con
RUTA_COMPARTIDA_ADMIN_METRICAS_ENABLED=false.

### Telemetría HTTP

Cada lote del worker de telemetría acumula datos por minuto y ruta normalizada
en solicitudes_http_metricas_minuto: solicitudes, respuestas 4xx/5xx, suma y
máximo de latencia, y un histograma de rangos de latencia. La retención es de
16 días y la poda se ejecuta como mantenimiento best-effort cada seis horas.
El tablero compara el período seleccionado con el período inmediatamente
anterior de la misma duración y agrupa la serie en minutos, cinco minutos u horas.

Los p50/p95 son aproximaciones calculadas desde los rangos del histograma, no
percentiles exactos por solicitud. Los buckets históricos comienzan a acumularse
después de desplegar esta versión; no existe backfill para telemetría anterior.
Las solicitudes individuales continúan sujetas a la ventana acotada de 300
registros y se consultan aparte para investigar errores recientes.

### Datos de negocio y cobertura

Los indicadores consultan usuarios, viajes, reservas, cobros confirmados y
reintegros completados directamente desde sus tablas de dominio. Se excluyen
viajes de demostración cuando aplica. "Usuarios con actividad auditada" cuenta
cuentas con escrituras funcionales registradas y no representa DAU/WAU de
sesiones, lecturas ni navegación. Las cancelaciones distinguen solicitudes
creadas con estado cancelado de cancelaciones cuyo estado cambió dentro del
período. Los movimientos se agrupan por moneda y se presentan desde unidades
menores (centavos).

El embudo deja búsquedas como "Sin datos aún": la app todavía no emite un evento
analítico de búsqueda. Solicitudes, aceptaciones y viajes finalizados se exponen
con la definición indicada en el payload; no se calcula una tasa de conversión
que mezcle etapas sin correlación temporal y de entidad suficiente.

### Versiones y proveedores externos

La app móvil envía X-App-Version y X-App-Platform. Se agregan únicamente
plataforma, versión y cantidad de solicitudes; no se almacena un identificador
de instalación ni de usuario. Por eso el tablero distribuye solicitudes
observadas, no personas únicas. El conteo de usuarios bloqueados por versión
mínima se mantiene como "Sin datos aún" hasta instrumentar un evento de
actualización/bloqueo que preserve privacidad.

El estado de Mercado Pago, push y mapas informa solo si hay credenciales
configuradas. No equivale a un chequeo real del proveedor. Los errores recientes
exponen ruta, método, código, duración y request ID; no hay stacktrace disponible
en la telemetría compacta. Se muestra un enlace a Sentry solo si se configura
SENTRY_PROJECT_URL.

### Despliegue y rollback

La inicialización idempotente crea las tablas agregadas junto con el esquema de
telemetría. En desarrollo/test las crea el bootstrap; en producción el proceso
migrate.py las crea antes de iniciar la API. Para deshabilitar el endpoint,
usar RUTA_COMPARTIDA_ADMIN_METRICAS_ENABLED=false; para detener la captura sin
eliminar agregados, usar RUTA_COMPARTIDA_ADMIN_METRICAS_CAPTURA_ENABLED=false.
Para ocultar el panel, usar VITE_ADMIN_METRICS_ENABLED=false. Los datos ya
acumulados no se eliminan por cambiar estos flags; la retención se aplica al
reanudar la captura.
