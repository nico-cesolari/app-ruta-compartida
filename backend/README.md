<!-- Archivo: backend/README.md -->
# Backend de Ruta Compartida

API construida con FastAPI y organizada como un **monolito modular**. Se despliega como una unidad; los módulos separan las capacidades del negocio sin crear servicios independientes.

## Estructura

```text
backend/
├── app.py                 composición ASGI de la API
├── compartido/            persistencia, eventos, adaptadores y servicios comunes
├── modulos/
│   ├── identidad/         acceso, sesiones, perfiles y roles
│   ├── viajes/            publicación, búsqueda, reservas y seguimiento
│   ├── mensajeria/        conversaciones, mensajes y ubicación
│   ├── social/            amistades, invitaciones y bloqueos
│   ├── pagos/             métodos, cobros, paquetes y checkout
│   ├── notificaciones/    bandeja, push y outbox
│   ├── soporte/           reclamos y administración
│   ├── historial/         historial y cronología
│   └── observabilidad/    salud y diagnóstico
├── semillas/              datos ficticios de desarrollo
├── test_*.py              pruebas unitarias, integración y arquitectura
└── requirements*.txt      dependencias de ejecución y desarrollo
```

Cada módulo concentra sus políticas, casos de uso, persistencia, modelos y adaptadores HTTP según la complejidad de su responsabilidad. Las dependencias entre módulos deben pasar por sus APIs públicas; la infraestructura transversal pertenece a `compartido/`.

Los archivos de compatibilidad que todavía existen en la raíz de `backend/` se mantienen mientras queden consumidores históricos. No deben utilizarse como destino de nuevas funcionalidades: los cambios nuevos se implementan dentro del módulo propietario.

## Migraciones

En producción, ejecutá `python migrate.py` una sola vez por despliegue antes de iniciar los procesos HTTP. La API productiva valida que el esquema exista, pero no ejecuta DDL ni re-cifrado en su lifespan. En desarrollo y tests se mantiene el bootstrap automático.

## Operación y capacidad

La configuración operativa se encuentra en el `.env` de la raíz del proyecto y tiene valores de referencia en [`../.env.example`](../.env.example):

- `WEB_CONCURRENCY` define los procesos Gunicorn. El pool principal distribuye `DATABASE_POOL_MAX_TOTAL` entre esos procesos, respetando `DATABASE_POOL_MAX_SIZE` como máximo por proceso.
- `TRUSTED_PROXY_IPS` define los CIDR de los reverse proxies controlados por la infraestructura. Es obligatorio en producción, se valida antes de iniciar la API y no admite redes globales (`0.0.0.0/0` o `::/0`). Configurá solo las IP/redes reales del balanceador; no confíes en `X-Forwarded-For` desde clientes directos.
- `ALLOWED_HOSTS` contiene los nombres de host o IP exactos separados por coma que puede recibir la API. Es obligatorio en producción, rechaza `*` y no acepta URLs completas. En desarrollo/test puede quedar vacío.
- Los límites de autenticación combinan IP y una identidad seudonimizada. OAuth aplica el límite por IP antes de verificar el token externo y, una vez verificada su firma/audiencia, aplica el límite por `sub` antes de sincronizar la cuenta en la base. Login y recuperación por correo limitan por email normalizado antes de ejecutar Argon2/consultas sensibles; refresh limita por IP antes de resolver el token opaco.
- `IDENTIDAD_RESERVA_KEY_K1` es la clave independiente para calcular las huellas HMAC de pasajeros externos en reservas. En despliegues heredados sin esta variable se usa el fallback versionado `fallback:jwt-secret:k1:`; configurá la clave dedicada y mantenela estable para no invalidar el índice existente.
- `EVENT_IMAGE_ALLOWED_HOSTS` define los hosts HTTPS exactos permitidos para portadas de eventos. El valor de ejemplo conserva las imágenes de demo en `images.unsplash.com`; añadí solo CDN controlados por el proyecto. Los eventos creados por usuarios quedan en moderación pendiente hasta que un operador o finanzas los apruebe.
- `DATABASE_POOL_TIMEOUT` limita cuánto espera una petición por una conexión. Los valores seguros predeterminados son 2 conexiones por proceso HTTP y 8 segundos de espera; el proceso `worker.py` limita su pool principal a 1 conexión cuando el despliegue no define valores explícitos. Las esperas superiores a 250 ms generan el evento estructurado `database_pool_wait`; los agotamientos registran `database_pool_timeout` con las estadísticas disponibles del pool.
- `CHAT_PUBSUB_POOL_MAX_TOTAL` y `CHAT_PUBSUB_POOL_MAX_SIZE` limitan el pool de publicación de eventos de chat de forma independiente.
- `NOTIFICACIONES_OUTBOX_CONCURRENCIA` configura entre 1 y 8 consumidores en el proceso dedicado `worker.py`. El valor inicial es 2.
- `NOTIFICACIONES_OUTBOX_RETENCION_DIAS` controla la retención de metadatos de envíos push exitosos. La limpieza se realiza cada hora, en lotes acotados, y no elimina la bandeja del usuario ni eventos pendientes/fallidos.
- La reclamación de eventos push prioriza el vencimiento (`disponible_en`) y usa `idx_notificaciones_outbox_reclamables`, un índice parcial sobre los estados pendientes/procesando. Los workers conservan el bloqueo compartido y el fencing token para impedir que un consumidor vencido confirme resultados ajenos.

El worker emite eventos JSON `outbox_delivery` con duración, intento, dispositivos aceptados/descartados/pendientes y nombre del consumidor. No registra los tokens Expo.

El proceso de reintegros valida la clave de idempotencia (ASCII imprimible, hasta 128 caracteres), los centavos enteros positivos y el adaptador de moneda antes de consultar al proveedor. Los valores inválidos se bloquean para revisión manual sin iniciar solicitudes HTTP. Los leases se identifican por token y un operador cuyo lease fue reemplazado no puede sobrescribir el resultado ni el error de la operación más reciente. La cola del panel usa un índice compuesto por estado, fecha e identificador; al filtrar por estado, la paginación conserva un orden determinista sin ordenar por una prioridad constante.

La conciliación de pagos de señas consulta solo pagos aprobados y pagina el historial en lotes de 50, con un máximo de 10 páginas (500 resultados) por ejecución. Descarga y valida todas las páginas antes de escribir el ledger; si la respuesta está incompleta, es inconsistente o supera el presupuesto, devuelve un error temporal y no inicia un checkout adicional ni confirma una conciliación parcial. Los pagos posteriores al primer lote también se revisan para detectar pagos duplicados y encolarlos como excedentes. Las señas de paquetes se confirman únicamente después de validar el pago aprobado, importe y moneda históricos y su orden comercial en Mercado Pago. Se exige que la orden pertenezca al paquete, que su `preference_id` figure en el historial durable de preferencias emitidas para ese paquete y que incluya el mismo pago aprobado e importe. Se admite el identificador de orden en `order.id` y en `merchant_order_id`; las preferencias vencidas se conservan para conciliar pagos tardíos y una preferencia no puede reasignarse a otro paquete. La migración recupera el ID de preferencia actualmente guardado en paquetes existentes. Si falta el vínculo o no coincide, el pago no modifica el ledger. Este control se aplica tanto a webhooks como a consultas de estado que recuperan pagos cuyo webhook todavía no llegó; la conciliación consulta cada orden comercial una sola vez por ejecución.

La telemetría HTTP conserva una ventana limitada de solicitudes y calcula latencia P95, rutas más lentas y rutas con más respuestas 4xx/5xx. Los paths se registran como plantillas de ruta para evitar almacenar identificadores personales.

## Gestión de imágenes y medios privados

Los medios nuevos pasan por `compartido.medios`, la inspección común de `compartido.imagenes` y el gateway `compartido.almacenamiento_privado`.

El perfil de conductor conserva el campo histórico `marca_modelo`, pero también admite `marca`, `modelo` y `version` como datos separados, junto con `anio`. Las nuevas columnas se agregan mediante migración no destructiva y los perfiles antiguos siguen consultándose sin backfill inventado. La selección futura debe consumir un catálogo con IDs estables y años disponibles; no se mantiene una lista local arbitraria de marcas/modelos. Las actualizaciones usan una revisión entera por perfil: cada escritura incrementa la revisión y las operaciones basadas en una lectura anterior se rechazan con conflicto HTTP 409, incluso si solo cambiaron datos y no la foto. La columna se incorpora con una migración aditiva y los registros existentes comienzan en revisión 1.
 Los módulos de negocio conservan la autorización y las referencias, pero no implementan clientes de Storage propios ni guardan Base64 en la base de datos.

La patente del vehículo no se expone en búsquedas ni detalles públicos: solo se presenta al conductor propietario o al pasajero cuya solicitud esté `aceptada`. Las solicitudes pendientes, rechazadas o canceladas no habilitan ese dato. La presentación de resultados firma las fotos privadas de conductor y vehículo en lotes de hasta 100 rutas por bucket, reutiliza la caché LRU de URLs temporales y conserva las imágenes externas de OAuth. Las llamadas a Storage se ejecutan después de cerrar la transacción de lectura SQL para no retener conexiones mientras se espera la red. El endpoint de detalle por ID y su variante por lote solo devuelven viajes publicados, del propio conductor o vinculados a una reserva de la cuenta autenticada; la relación de reserva se resuelve con `idx_reservas_viaje_pasajero`.

La búsqueda pública de viajes pagina por keyset con comparación lexicográfica sobre `(fecha_salida, id)`. En páginas siguientes, el límite inferior temporal se eleva al mayor entre la hora actual y la fecha del cursor, de modo que el índice compuesto parcial de viajes publicados disponibles comienza cerca de la página actual. Los cursores se limitan a 512 caracteres, se decodifican con Base64 estricto y requieren timestamp ISO con zona horaria.

La validación de horarios superpuestos entre pasajeros no recorre todo el historial activo: consulta únicamente viajes con salida dentro de la ventana candidata de 18 días previos al inicio y hasta el fin estimado del nuevo recorrido. La ventana es conservadora respecto del máximo que puede producir el estimador geográfico actual; el índice `idx_viajes_fecha_salida_id` limita la búsqueda por fecha y `idx_reservas_viaje_estado` resuelve las solicitudes activas de cada viaje.

Los namespaces determinan el bucket privado:

| Namespace | Bucket | Uso |
| --- | --- | --- |
| `perfiles/` | `SUPABASE_USER_MEDIA_BUCKET` (`user-media`) | Avatares y fotos de perfil |
| `vehiculos/` | `SUPABASE_USER_MEDIA_BUCKET` (`user-media`) | Foto principal del vehículo |
| `licencias/` | `SUPABASE_IDENTITY_DOCUMENTS_BUCKET` (`identity-documents`) | Documentos de identidad sensibles |
| `viajes/`, `amigos/` | `SUPABASE_CHAT_MEDIA_BUCKET` (`chat-media`) | Adjuntos de conversaciones |
| `identidad/` | Bucket histórico de chat | Compatibilidad con objetos existentes |

Los buckets se crean en modo privado al primer uso y el backend verifica que no sean públicos. Las claves son opacas e inmutables; las respuestas entregan URLs firmadas con vencimiento, no las rutas internas. La firma se genera después de aplicar la política de acceso del módulo correspondiente.

Las fotos de perfil y vehículos se validan por firma/formato real, se orientan con EXIF, se convierten a JPEG y se reducen en el servidor (avatar hasta 1024 px; vehículo hasta 1920 px). Se limita la resolución para acotar el consumo de memoria. Las licencias se validan, pero se conserva el original para no degradar el texto usado en la verificación.

La sustitución de una imagen primero guarda la nueva referencia y después encola la anterior para borrado. Si una compensación de Storage falla, la cola durable de eliminaciones reintenta el trabajo. Los registros heredados bajo `identidad/` siguen resolviendo al bucket anterior; no se mueven automáticamente.

Antes de migrar datos Base64 históricos, configurá los tres buckets, generá un backup y ejecutá desde `backend/`:

```bash
python migrar_media_identidad.py
```

El migrador procesa lotes de 20 registros mediante paginación keyset y actualiza cada referencia con compare-and-swap. Es seguro volver a ejecutarlo: solo vuelve a seleccionar filas que todavía contienen un `data:image/`.

## Documentación técnica

- [Arquitectura modular](../docs/backend/arquitectura-modular.md)
- [Estructura del backend](../docs/backend/estructura-del-backend.md)
- [Autenticación y seguridad](../docs/backend/seguridad-de-autenticacion.md)
- [Persistencia PostgreSQL/Supabase](../docs/backend/postgresql-supabase.md)
- [Panel de soporte](../docs/backend/panel-de-soporte.md)
- [Adjuntos privados del chat](../docs/backend/adjuntos-privados-del-chat.md)
- [Datos de demostración](../docs/backend/datos-de-demostracion.md)

## Validación

Desde esta carpeta:

```bash
python -m pytest -q
ruff check .
```

Para preparar e iniciar la aplicación móvil junto con la API y el worker, seguí el [README principal](../README.md) y la [guía de ejecución local](../docs/operaciones/ejecutar-y-probar.md).


## Verificación y disputas de patentes

Cada vehículo expone el campo aditivo `estado_patente`: `verificada` o `pendiente_verificacion`. Los vehículos históricos se migran como verificados para no interrumpir viajes ni titulares existentes. Cuando otra cuenta registra una patente activa ya reclamada, su vehículo se guarda en estado pendiente y no reemplaza ni deshabilita el registro verificado. El vehículo pendiente aparece en la flota, pero no puede ser principal ni utilizarse para publicar viajes.

**Flujo de disputa propuesto:** desde Soporte, el conductor crea un ticket de tipo `seguridad`, identifica el ID del vehículo y la patente, e indica qué evidencia acredita su titularidad para que Soporte le habilite un canal seguro de recepción. El equipo revisa el caso y contrasta el registro vigente antes de resolverlo. La verificación no se transfiere automáticamente por antigüedad del ticket, y el titular que ya estaba verificado sigue habilitado durante la revisión. Un vehículo pendiente no se habilita para publicar hasta que la disputa se resuelva.

