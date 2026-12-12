<!-- Archivo: docs/backend/arquitectura-modular.md -->
# Arquitectura del backend

Ruta Compartida se mantiene como **monolito modular**: una aplicación FastAPI, un proceso y una persistencia compartida. Los módulos son límites de código, no microservicios.

## Responsabilidades por dominio

| Módulo | Responsabilidades | Límite público |
|---|---|---|
| Identidad | Autenticación, perfil, licencias, roles de cuenta y perfil de conductor | modulos.identidad.api |
| Viajes | Eventos, publicación/búsqueda, paradas, pasajeros guardados, solicitudes, reservas, calificaciones, seguimiento y ETA | modulos.viajes.api |
| Mensajería | Chat de viaje y amistades, adjuntos y ubicación compartida en chat | modulos.mensajeria.api |
| Social | Amistades, invitaciones, bloqueos y política de visibilidad de perfiles públicos | modulos.social.api |
| Pagos y paquetes | Métodos de pago, envíos/paquetes, checkout y webhook de Mercado Pago | modulos.pagos.api |
| Notificaciones | Bandeja interna, tokens push, correo y entrega de notificaciones | modulos.notificaciones.api |
| Soporte | Reclamos, administración, moderación y auditoría operativa | modulos.soporte.api |

## Capas internas

Cada módulo separa sus responsabilidades en capas. Se conserva una única aplicación y base de datos; la separación es de código y dependencias.

- **API pública**: única frontera de importación entre módulos.
- **Presentación**: routers HTTP/WebSocket, dependencias de FastAPI y códigos de respuesta. No concentra SQL ni reglas de negocio.
- **Aplicación**: coordina operaciones y casos de uso.
- **Dominio**: reglas, invariantes, políticas y estrategias variables.
- **Persistencia**: repositorios que concentran SQL y acceso a tablas del dominio.
- **Composición**: arma routers y dependencias; no contiene reglas de negocio.

Los archivos históricos como main.py, viajes.py, soporte.py y db.py son fachadas temporales de compatibilidad. Las implementaciones nuevas no deben agregar lógica en esas fachadas.

## Persistencia de Identidad por agregado

El antiguo `identidad/repositorio.py` ya no concentra consultas de usuarios, documentos y credenciales. Se mantiene únicamente como fachada que reexporta los nombres históricos:

- **repositorio_licencias.py**: licencia de conducir, normalización del nombre del documento, vigencia y revocación del rol conductor cuando el documento vence.
- **repositorio_perfiles.py**: cuenta de usuario, perfil personal y perfil del vehículo del conductor.
- **repositorio_registros.py**: altas locales, verificaciones pendientes por correo, confirmación atómica de cuentas y asignación inicial del rol pasajero.
- **repositorio_credenciales.py**: credenciales y tokens de recuperación de contraseña.
- **repositorio_roles.py**: asignación y consulta de roles sobre la conexión activa.
- **repositorio_cuenta.py** y **servicio_eliminacion_cuenta.py**: borrado de datos personales y coordinación de la purga transversal.

`identidad.api` importa desde los repositorios propietarios y es el contrato que usan los demás módulos. `db.py` continúa reexportando las funciones históricas para no exigir una migración de todos los consumidores en el mismo cambio.

## Gestores de casos de uso

Cada operación de aplicación con coordinación propia tiene un gestor explícito. El gestor cumple el rol **Controller de GRASP**: recibe la intención desde el adaptador, coordina la transacción y delega consultas, persistencia, políticas y notificaciones en colaboradores. Sus dependencias externas se reciben por constructor para permitir sustitución en pruebas y composición.

En Viajes, el ciclo de solicitudes se distribuye en:
- **GestorConsultaSolicitudes**: consulta por viaje y consulta personal.
- **GestorDecisionSolicitudes**: decisión de solicitudes en bloque y control de concurrencia.
- **GestorModificacionSolicitud**: modificación de cantidad, asientos y método de pago.
- **GestorPuntoEncuentro**: definición y notificación del punto acordado.
- **GestorCancelacionSolicitud**: cancelación y liberación de asientos reservados.

Las funciones públicas históricas se conservan como fachadas delgadas para no romper routers ni consumidores existentes; delegan en el gestor y no duplican reglas. Se evita crear un gestor por cada función auxiliar: la unidad es el caso de uso, no cada método interno. Cuando un archivo contiene varios casos de uso independientes, cada uno tiene su propio gestor o un gestor de consulta con operaciones explícitas y cohesivas.

El catálogo de eventos se coordina mediante **GestorEventos** (listado, viajes asociados y alta). La libreta de participantes utiliza **GestorPasajerosGuardados** (consulta, alta/actualización y eliminación). Ambos componen sus dependencias por constructor y mantienen fachadas de compatibilidad para los consumidores existentes. El registro de actividad se delega en **GestorRegistroActividad**, que recibe la conexión de la transacción originaria y permite sustituir el repositorio, generador de identificadores y reloj; de ese modo no abre una transacción independiente ni pierde atomicidad con el cambio que la originó.

En Social y Notificaciones se aplica el mismo criterio:
- **GestorAmistades** y **GestorInvitaciones**: solicitudes de amistad, creación de chats al aceptar y ciclo de vida de enlaces de invitación.
- **GestorConversacionesAmigos**: creación idempotente de conversaciones directas, normalización del par de usuarios y bloqueo del recurso. Los gestores de amistades e invitaciones lo reciben como colaborador, en vez de depender de una función interna de otro caso de uso.
- **GestorBloqueos**: consulta, alta y baja de bloqueos.
- **GestorPerfilesPublicos**: evaluación de visibilidad, composición de datos del perfil y presentación.
- **GestorBandejaNotificaciones**: tokens push, bandeja, lectura/eliminación de notificaciones e historial personal.

En Mensajería, **ErrorMensaje** vive en el contrato común `modulos.mensajeria.errores`; los gestores de mensajes y conversaciones lo comparten sin importarse entre sí. El adaptador HTTP traduce ese error a su estado de respuesta. Así la coordinación entre casos de uso no depende de la ubicación de un gestor concreto.

En Mensajería, **GestorWebSocketChat** coordina la conexión, autorización de participantes, eventos `ping`/`typing` y desconexión contra el puerto `ConexionWebSocket`. La autenticación usa `identidad.api.autenticar_usuario_por_token`, que aplica la verificación de `token_version` sin filtrar excepciones HTTP al caso de uso; por lo tanto, el cierre global de sesiones se aplica tanto a HTTP como a WebSocket. El composition root permite inyectar el gestor para pruebas o configuraciones alternativas.

En Mensajería, **GestorUbicacionesChat** coordina los siete casos de uso del ciclo de ubicación: envío fijo, inicio/actualización/consulta/detención de sesiones en tiempo real, expiración y cierre asociado a la finalización de un viaje. El gestor recibe por constructor los colaboradores de persistencia, notificación, bloqueo, amistad y reloj; el trabajador periódico y Viajes conservan sus fachadas públicas de compatibilidad.

En Identidad, los gestores separan los flujos por responsabilidad:
- **GestorPerfilCuenta**: modificación del perfil personal y eliminación coordinada de la cuenta.
- **GestorLicenciaConducir**: consentimiento, análisis, persistencia y consulta de licencias.
- **GestorPerfilConductor**: alta, consulta y actualización del vehículo.
- **GestorOAuth**: sincronización de cuentas Google y Apple después de verificar los tokens en el adaptador.
- **GestorAutenticacionCorreo**: registro, confirmación, reenvío, recuperación, restablecimiento y autenticación por correo.
- **GestorSesiones**: emisión inicial, rotación de refresh tokens y revocación global de sesiones; la verificación de JWT se mantiene como dependencia de presentación.
- **GestorEliminacionCuenta**: coordinación transaccional de la purga en Soporte, Notificaciones, Mensajería, Social, Pagos, Viajes e Identidad, usando exclusivamente las APIs públicas de cada módulo.

Los casos de uso y las integraciones de Identidad lanzan **ErrorIdentidad**, que transporta un código de aplicación y un mensaje sin importar FastAPI. `rutas/dependencias.py` contiene la dependencia JWT de presentación, `adaptadores_http.py` traduce los errores y `main.py` registra el manejador. Las fachadas históricas se conservan, pero el gestor no conoce el protocolo HTTP.

En Pagos, cada flujo con coordinación propia tiene un gestor independiente:
- **GestorMetodosPago**: alta, consulta, selección principal y eliminación de métodos según su finalidad.
- **GestorPaquetes**: solicitud, consulta, transición de estado y cancelación de envíos.
- **GestorCobrosViaje**: generación de QR y confirmación idempotente de cobros por asiento.
- **GestorCheckoutPaquetes**: creación de preferencias, validación de webhooks firmados y conciliación de señas.

Las rutas de Pagos componen estos gestores y traducen sus errores de aplicación a respuestas HTTP. La integración transversal con Mercado Pago usa `ErrorServicioPago`; `adaptadores_http.py` lo convierte en HTTP desde el composition root, por lo que `servicios.py` no importa FastAPI.

En Soporte, las consultas administrativas se organizan mediante gestores de panel:
- **GestorTickets**: autenticación móvil, creación, seguimiento propio, consulta y actualización administrativa, con historial, notificación y auditoría.
- **GestorModeracion**: lectura y revisión de reportes con auditoría.
- **GestorActividadPanel** y **GestorCalificacionesPanel**: consultas paginadas de actividad, notificaciones y calificaciones.
- **GestorCatalogosPanel**: eventos, medios de pago, paquetes y licencias.
- **GestorReservasPanel**, **GestorViajesPanel**, **GestorUsuariosPanel** y **GestorResumenSoporte**: consultas operativas específicas para el panel.

En Identidad, los flujos de perfil mantienen gestores distintos por responsabilidad:
- **GestorPerfilCuenta**: actualización de datos personales, almacenamiento de fotografía y eliminación coordinada de la cuenta.
- **GestorLicenciaConducir**: consentimiento, análisis, persistencia, renovación y consulta de la licencia.
- **GestorPerfilConductor**: alta, actualización y consulta de los datos del vehículo.

**GestorRolesViaje** coordina el cambio de roles: consulta en Identidad los requisitos de habilitación del conductor y valida en la transacción de Viajes que no se eliminen roles con viajes o reservas activos. La persistencia de roles sigue siendo responsabilidad de Identidad.

## Estrategias polimórficas

Se usa polimorfismo cuando la regla depende del tipo de entidad o del comportamiento elegido, no para envolver operaciones triviales:

- **PoliticaRol**: autorización general o con requisitos específicos del conductor.
- **EstrategiaPasajero**: normalización de pasajeros registrados y acompañantes sin cuenta.
- **EstrategiaExtremo**: resolución de un extremo del viaje como evento o localidad.

La composición selecciona la estrategia concreta y los casos de uso trabajan contra el contrato común. Agregar un comportamiento debe requerir una nueva estrategia, no una cadena creciente de condicionales dentro del router.

## Regla de tamaño y reutilización

Los métodos nuevos o refactorizados deben tener **20 líneas físicas como máximo**, incluyendo firma y docstring. Las operaciones extensas se dividen por responsabilidad en helpers, políticas, repositorios o casos de uso con nombres explícitos. La prueba test_arquitectura_metodos.py aplica esta regla a servicios, estrategias, repositorios, colaboradores de eliminación y handlers de los routers modulares; además verifica que los routers deleguen y no ejecuten SQL directamente.

Se evita duplicar consultas, validaciones y conversiones. Un módulo reutiliza las capacidades de otro a través de su api.py, nunca importando detalles internos de repositorios ajenos.

## Estructura del backend

```text
backend/
├── app.py                           # composición y prefijos de API
├── main.py                          # composition root compatible
├── db.py                            # fachada de persistencia
└── modulos/
    ├── identidad/
    │   ├── api.py
    │   ├── modelos.py
    │   ├── repositorio_*.py
    │   └── servicio_eliminacion_cuenta.py
    ├── viajes/
    │   ├── api.py
    │   ├── composicion.py
    │   ├── modelos.py
    │   ├── repositorio_*.py
    │   ├── servicio_*.py
    │   └── router_*.py
    ├── mensajeria/
    │   ├── api.py
    │   ├── modelos.py
    │   ├── composicion.py
    │   ├── repositorio_*.py
    │   ├── servicio_*.py
    │   └── router_*.py
    ├── social/
    │   ├── api.py
    │   ├── composicion.py
    │   ├── repositorio_*.py
    │   ├── servicio_*.py
    │   └── router_*.py
    ├── pagos/
    │   ├── api.py
    │   ├── repositorio_*.py
    │   ├── servicio_*.py
    │   └── router_*.py
    ├── notificaciones/
    │   ├── api.py
    │   ├── observadores.py
    │   ├── repositorio.py
    │   └── router.py
    └── soporte/
        ├── api.py
        ├── repositorio_*.py
        ├── servicio_*.py
        └── router_*.py
```

## Flujo de solicitudes y reservas

El ciclo de vida de las solicitudes usa una separación explícita por capa:

- **router_solicitudes.py**: registra rutas FastAPI, valida esquemas de entrada y traduce errores de aplicación a respuestas HTTP.
- **servicio_solicitudes.py**: coordina autorización, reglas de reserva, transacciones, cambios de estado, asientos, actividades y notificaciones.
- **repositorio_solicitudes.py**: concentra las consultas y escrituras SQL de solicitudes y disponibilidad.

**router_solicitudes_gestion.py** queda temporalmente como fachada de compatibilidad. La composición principal ya importa el router con el nombre nuevo. La aceptación de asientos se actualiza con una condición atómica (asientos_disponibles >= cantidad) y la operación se ejecuta dentro de la misma transacción que confirma la solicitud.

## Creación de solicitudes de reserva

La creación de una reserva se separa de la lectura y gestión posterior de solicitudes:

- **router_solicitudes_creacion.py**: conserva POST `/viajes/{viaje_id}/solicitudes`, el estado 201 y el nombre `solicitar_reserva`; solo traduce errores de aplicación.
- **servicio_solicitudes_creacion.py**: coordina el rol pasajero, vigencia del viaje, condiciones de mascotas/bebés, medios de pago, capacidad y asientos elegidos, normalización de pasajeros, identidades duplicadas y superposición horaria.
- **repositorio_solicitudes_creacion.py**: concentra lectura del viaje, detección de solicitudes activas, reservas para detectar solapamientos, escritura de la solicitud y creación de la conversación.

El caso de uso mantiene `BEGIN IMMEDIATE` desde las validaciones de disponibilidad hasta la inserción de la solicitud, la conversación, la notificación y las dos actividades. La respuesta sigue usando `presentar_solicitud` para conservar el contrato existente.

## Gestión de paradas de viaje

Las paradas tienen un flujo separado del resto de la publicación:

- **router_paradas.py**: conserva GET y POST `/viajes/{viaje_id}/paradas`, POST de estado y DELETE por ID; mantiene los nombres de operación originales.
- **servicio_paradas.py**: aplica la autorización (conductor o pasajero con reserva aceptada para lectura), valida el estado del viaje y del seguimiento, asigna el orden, notifica pasajeros y registra actividad.
- **repositorio_paradas.py**: concentra la lectura del viaje y del seguimiento, consultas de reservas aceptadas, inserción, actualización, eliminación y reordenamiento.

Completar una parada requiere que el seguimiento del viaje esté iniciado y no finalizado. Eliminar una parada completada o de un viaje cerrado se rechaza. Al eliminar una parada pendiente, las siguientes se reordenan sin dejar huecos.

## Publicación de viajes

El alta de un viaje dejó de vivir dentro del handler HTTP:

- **servicio_publicacion.py**: valida fecha y condiciones, resuelve origen/destino, prepara el layout, controla plazas bloqueadas y coordina las paradas y la actividad.
- **repositorio_publicacion.py**: concentra la lectura del vehículo y las inserciones/actualizaciones del viaje, layout y paradas.
- **router_publicacion.py**: conserva `POST /viajes` y traduce los errores de validación al mismo estado HTTP 422.

El caso de uso mantiene toda la operación dentro de una transacción; si falla una parada o la configuración inicial de asientos, no debe quedar un viaje publicado a medias.

## Búsqueda de viajes

La lectura de resultados también está separada del alta:

- **router_busqueda_viajes.py**: conserva `GET /viajes` y `GET /mis-viajes-conductor`, junto con sus filtros y nombres de operación.
- **servicio_busqueda_viajes.py**: valida filtros, consulta el repositorio y normaliza los datos del conductor, vehículo, duración, pagos y disponibilidad real.
- **repositorio_busqueda_viajes.py**: concentra la consulta SQL, los filtros de fecha/origen/destino/evento y la consulta de IDs del conductor.

`router_publicacion.py` queda limitado a `POST /viajes`. La disponibilidad se vuelve a comprobar después de reconciliar el estado de los asientos, para no devolver viajes sin plazas cuando se excluyen los completos.

## Seguimiento GPS, WebSocket y ETA

El seguimiento en tiempo real separa la persistencia, el caso de uso, la consulta externa de rutas y los dos transportes:

- **router_seguimiento_http.py**: conserva POST de inicio, POST de ubicación y los dos GET históricos (`/ubicacion` y `/seguimiento`), incluidos sus nombres de operación.
- **router_seguimiento_websocket.py**: autentica el primer frame, valida el rol del conductor, recibe posiciones del conductor y emite novedades a pasajeros con reserva aceptada.
- **servicio_seguimiento.py**: aplica autorización de participantes, inicia y actualiza el seguimiento, coordina notificaciones, decide cuándo recalcular ETA y presenta la respuesta.
- **repositorio_seguimiento.py**: concentra la lectura del viaje, reservas aceptadas, escritura del inicio y actualización de posición/ETA.
- **proveedor_rutas.py**: adapta Google Directions y conserva la estimación de distancia en línea recta cuando el proveedor no está disponible o no hay destino GPS.
- **router_seguimiento.py**: compone REST y WebSocket y conserva el punto de montaje usado por `viajes/composicion.py`.

El conductor es el único que publica coordenadas. Los pasajeros solo reciben cambios y la autorización se vuelve a comprobar en cada lectura. El cálculo de ruta externa se limita a una actualización cada 45 segundos, como en el flujo anterior.

## Catálogo de eventos

El catálogo de Eventos está separado del flujo de publicación de viajes:

- **router_eventos.py**: endpoints HTTP de búsqueda, creación y viajes relacionados.
- **servicio_eventos.py**: validación del rango, construcción de eventos y coordinación de viajes asociados.
- **repositorio_eventos.py**: filtros SQL, inserción y consulta de eventos y viajes relacionados.

`router_publicacion.py` conserva exclusivamente el alta de viajes; la búsqueda vive en router_busqueda_viajes.py y la administración de plazas en router_gestion_asientos.py. Las rutas y códigos HTTP anteriores se mantienen.

## Administración de asientos

La edición de asientos del conductor se separa del router de publicación:

- **router_gestion_asientos.py**: conserva el endpoint PUT y traduce errores de aplicación.
- **servicio_gestion_asientos.py**: valida propiedad y estado del viaje, selección de plazas, conflictos con reservas y transición de disponibilidad.
- **repositorio_gestion_asientos.py**: consulta el viaje propio y persiste los bloqueos y plazas ocupadas.

El cálculo de solicitudes y reservas existentes sigue centralizado en `estado_asientos.py`; el nuevo caso de uso lo reutiliza y no vuelve a implementar ese algoritmo. La ruta `/viajes/{viaje_id}/asientos` mantiene el mismo método, cuerpo y nombre de operación.

## Estado, finalización y cancelación de viajes

El cierre de un viaje también está separado del adaptador HTTP:

- **router_estado_viaje.py**: conserva POST `/viajes/{viaje_id}/finalizar` y `/viajes/{viaje_id}/cancelar`, con sus nombres OpenAPI originales.
- **servicio_estado_viaje.py**: valida el rol y la propiedad, aplica `EstadoViaje`, coordina seguimiento, reservas, actividad, notificaciones y cierre de ubicación.
- **repositorio_estado_viaje.py**: concentra la consulta del viaje propio y las escrituras de seguimiento, reservas y paquetes.

Finalización y cancelación mantienen sus transacciones anteriores: cancelar comienza con `BEGIN IMMEDIATE`; ambas operaciones cierran las sesiones de ubicación después de confirmar la transacción principal. La cancelación notifica a pasajeros y a usuarios con paquetes pendientes, sin tocar paquetes ya entregados.

## Roles de cuenta y dependencias de Viajes

La modificación de roles separa la propiedad de los datos de la regla que los protege:

- **Identidad** (`api.py`, `modelos.py`, `repositorio_roles.py`): define el esquema y expone la consulta y escritura de roles, junto con la validación de licencia y perfil de conductor.
- **Viajes** (`router_roles.py`, `servicio_roles.py`, `repositorio_roles_viaje.py`): mantiene las rutas existentes y comprueba que no se quite el rol conductor con viajes registrados ni el rol pasajero con reservas pendientes o aceptadas.

El repositorio de Identidad recibe la conexión activa y actualiza los roles dentro de la misma transacción que verifica las dependencias de Viajes. Identidad no consulta tablas de viajes ni reservas.

## Mensajería por canal y ciclo de vida

Mensajería separa el transporte REST del tiempo real y agrupa los endpoints por canal:

- **router_viajes.py**: rutas del chat asociado a una reserva o viaje.
- **router_amigos.py**: rutas del chat directo entre amistades.
- **router_adjuntos.py**: entrega del fallback local mediante enlaces firmados.
- **router_websocket.py** y **servicio_websocket.py**: autenticación del primer frame, autorización de participantes, eventos `ping`/`typing` y limpieza al desconectar.
- **servicio_mensajes.py**: un único caso de uso para enviar mensajes de ambos canales, con idempotencia por `client_id`, notificación y confirmación de entrega.
- **servicio_conversaciones.py** y **repositorio_conversaciones.py**: bandejas, paginación, marcación de lectura/notificaciones y eventos `messages_read`.
- **repositorio_mensajes.py**: persistencia de mensajes por un mapa cerrado de canales `viaje` y `amigo`.

`router.py` se mantiene como fachada de composición REST y `composicion.py` monta REST y WebSocket juntos. Los paths, métodos HTTP y nombres de operación existentes se mantienen.

## Ubicación compartida

La ubicación fija y en tiempo real pertenece a Mensajería y se divide en cuatro capas:

- **modelos_ubicaciones.py**: esquemas de entrada y validación de coordenadas/duración.
- **router_ubicaciones.py**: conserva los cinco endpoints de ubicación, traduce errores y registra los mismos nombres OpenAPI.
- **servicio_ubicaciones.py**: autoriza participantes, bloqueos y amistades; aplica la ventana del viaje, estados de sesión y notificaciones. No inicia procesos al importarse.
- **repositorio_ubicaciones.py**: concentra la migración de sesiones, índices y SQL de mensajes, coordenadas y expiración.
- **trabajador_limpieza_ubicaciones.py**: inicializa el esquema y ejecuta la expiración/purga periódica. `app.py` y la fachada compatible `main.py` administran su inicio y detención mediante el mismo lifespan de FastAPI.

`mensajeria/composicion.py` monta el router de ubicación junto con REST y WebSocket. `mensajeria/ubicaciones.py` y `chat_ubicaciones.py` quedan como fachadas para conservar `crear_router`, `finalizar_sesiones_de_viaje`, marcadores y utilidades históricas. `main.py` ya no registra las rutas por segunda vez.

La sesión mantiene el protocolo de mensaje `live_location`; las actualizaciones reemplazan el último punto y no guardan un historial de coordenadas. El trabajador de ciclo de vida expira sesiones y purga latitud/longitud después de 24 horas, manteniendo el mensaje de chat sin el dato sensible. La limpieza ya no arranca como efecto lateral de importar el servicio y registra los fallos en el log del backend.

## Bloqueos como capacidad de Social

Los bloqueos dejaron de pertenecer a Mensajería:

- **repositorio_bloqueos.py** concentra las consultas y escrituras de `usuarios_bloqueados`.
- **servicio_bloqueos.py** valida objetivos, estado y operaciones de bloquear/desbloquear.
- **router_bloqueos.py** publica las rutas de bloqueo, consultadas desde la composición de Social.
- `social.api.bloqueo_activo` es el contrato que usan Mensajería, Adjuntos y WebSocket para impedir interacciones entre cuentas bloqueadas.

## Pasajeros guardados para reservas

La libreta de pasajeros guardados pertenece a Viajes porque sus registros se usan al crear solicitudes y seleccionar acompañantes:

- **router_pasajeros_guardados.py**: conserva GET, POST y DELETE de `/me/pasajeros-guardados`.
- **servicio_pasajeros_guardados.py**: reutiliza la estrategia de normalización de pasajeros registrados e invitados, y aplica deduplicación por usuario o nombre/apellido.
- **repositorio_pasajeros_guardados.py**: concentra las consultas, actualizaciones, inserciones y borrado restringido al propietario.

Social deja de administrar esta tabla; la validación de que una persona registrada forme parte de la lista de amistades se mantiene en la estrategia de pasajeros existente.

## Perfiles públicos

Social conserva la política de acceso a perfiles porque depende de la relación entre cuentas:

- **router_perfiles_publicos.py**: publica GET `/usuarios/{usuario_id}/perfil-publico` y conserva el nombre de operación `obtener_perfil_publico`.
- **servicio_perfiles_publicos.py**: decide si el perfil puede verse (propietario, sin bloqueo y con actividad compartida o viajes publicados) y compone una vista segura.
- **repositorio_perfiles_publicos.py**: concentra la lectura específica de datos públicos, relaciones, reseñas, verificación y vehículo.

La consulta de usuario selecciona solo campos públicos y no retorna email ni teléfono. Las rutas de perfil y su respuesta se mantienen.

## Amistades e invitaciones

Social separa ahora las dos capacidades REST que quedaban agrupadas en un único router:

- **router_amistades.py**: lista amistades y solicitudes, acepta solicitudes recibidas y elimina las rechazadas.
- **router_invitaciones.py**: crea enlaces de invitación, consulta su estado, y gestiona aceptación y rechazo.
- **servicio_amistades.py**: aplica transiciones, validaciones, idempotencia de invitaciones, creación del chat y notificaciones.
- **repositorio_amistades.py**: concentra las consultas y escrituras SQL de amistades e invitaciones.
- **adaptadores_http.py**: convierte errores de aplicación a códigos HTTP sin acoplar el servicio a FastAPI.

`social/router.py` queda como fachada de composición para mantener imports anteriores. Se conservan los ocho paths, métodos, nombres de operación y los errores HTTP del contrato anterior.

## Eliminación transversal de cuenta

El borrado de cuenta conserva una sola conexión y una única transacción, pero cada dominio limpia sus propias tablas:

- **identidad/servicio_eliminacion_cuenta.py**: abre la conexión, comprueba la cuenta, coordina colaboradores y elimina la identidad al final.
- **soporte/limpieza_cuenta.py**: elimina reportes de mensajes vinculados al usuario y sus conversaciones.
- **notificaciones/limpieza_cuenta.py**: elimina tokens y notificaciones relacionadas con la cuenta, sus viajes, reservas, paquetes, eventos y ubicaciones.
- **mensajeria/limpieza_cuenta.py**: elimina conversaciones, mensajes y ubicaciones compartidas.
- **social/limpieza_cuenta.py**: elimina amistades y bloqueos, anonimiza respuestas a invitaciones de terceros y borra invitaciones creadas por la cuenta.
- **pagos/limpieza_cuenta.py**: notifica a propietarios de paquetes afectados antes de retirar paquetes y métodos de pago.
- **viajes/limpieza_cuenta.py**: devuelve plazas reservadas, anonimiza referencias a eventos creados por la cuenta y elimina reservas, viajes, eventos, calificaciones y pasajeros guardados.
- **identidad/repositorio_cuenta.py**: elimina credenciales, tokens de recuperación, registros pendientes, perfil, licencia, roles y el usuario principal.

Todos los colaboradores reciben la misma conexión; ninguno abre una transacción propia. Si una operación falla, el context manager de persistencia revierte la operación completa. `db.eliminar_cuenta` conserva la firma y el resultado booleano anteriores.

## Pagos y paquetes por capacidad

Pagos separa los métodos de pago del ciclo de vida de los envíos y de la conciliación con Mercado Pago:

- **repositorio_metodos_pago.py**: CRUD de métodos, selección del principal y aislamiento por finalidad (`pago` o `cobro`).
- **servicio_metodos_pago.py** y **router_metodos.py**: validan el rol/estado documental desde `identidad.api`, aplican las reglas de finalidad y exponen los cuatro endpoints con sus nombres anteriores.
- **repositorio_paquetes.py**: inserción, listado, consulta, cancelación, estados de seña y consultas sobre paquetes recibidos.
- **servicio_paquetes.py**: verifica que el viaje acepte envíos, controla roles y propietario, aplica las transiciones `pendiente → aceptado → entregado`, y notifica dentro de la transacción de cambio de estado.
- **router_paquetes_operaciones.py**: adaptador HTTP de configuración, solicitud, listados, transición y cancelación.
- **servicio_checkout_paquetes.py**: construye la preferencia de Mercado Pago, valida HMAC, concilia pagos aprobados por referencia, moneda e importe, y consulta el estado remoto.
- **router_checkout_paquetes.py**: adaptador de checkout, webhook y consulta de seña; conserva la opción `incluir_webhook` para entornos donde el webhook se monta por separado.
- **repositorio_cobros_viaje.py**: métodos de lectura/inserción de confirmaciones por asiento y consulta del enlace de cobro configurado.
- **servicio_cobros_viaje.py**: genera el QR, valida el dominio del enlace de Mercado Pago y confirma manualmente cada asiento con idempotencia. La fachada delega en `GestorCobrosViaje`; no conserva implementaciones alternativas inalcanzables.
- **router_cobro_viaje.py**: conserva POST `/viajes/{viaje_id}/qr-cobro` y `/viajes/{viaje_id}/cobros/{pasajero_id}/confirmar` con los nombres de operación originales.
- **viajes/repositorio_cobros.py**: ofrece las lecturas mínimas del viaje propio y de la reserva aceptada usadas por Pagos a través de `viajes.api`.
- **repositorio.py**: fachada de compatibilidad que reexporta los repositorios de métodos y paquetes.

La elegibilidad de paquetes se consulta mediante `viajes.api.obtener_viaje_para_envio`; la conciliación del QR utiliza las lecturas públicas de viaje y solicitud aceptada de `viajes.api`. Pagos no consulta directamente las tablas de Viajes. La confirmación de cobro abre `BEGIN IMMEDIATE`, valida la reserva y el número de asiento, y guarda una única confirmación por asiento; el reintento devuelve el registro existente. La matriz del QR reconstruye su estado desde la persistencia, no desde el cliente. Los paths, métodos HTTP, nombres de operación y códigos de respuesta previos se conservan.

## Consultas operativas de Viajes y Reservas en Soporte

Las vistas administrativas de viajes y reservas tienen repositorios y servicios separados:

- **repositorio_viajes_panel.py**: filtros por origen, destino, conductor y estado; consulta los datos del viaje y el total de solicitudes vinculadas.
- **servicio_viajes_panel.py**: autoriza al administrador, aplica paginación y compone la respuesta.
- **repositorio_reservas_panel.py**: joins de pasajero, conductor y viaje, con filtros de texto sobre los datos visibles.
- **servicio_reservas_panel.py**: autoriza al administrador y pagina resultados.
- **router_viajes.py** y **router_reservas.py**: adaptadores HTTP sin SQL, conservan `admin_viajes` y `admin_reservas`.

Las rutas y el formato `{items, total, limit, offset}` se mantienen. Estas consultas son de lectura operativa; no sustituyen ni duplican las reglas de Viajes o Reservas.

## Usuarios del panel de Soporte

La consulta administrativa de usuarios queda separada en tres piezas:

- **router_usuarios.py**: conserva GET `/mobile/soporte/admin/usuarios` y el nombre `admin_usuarios`.
- **repositorio_usuarios_panel.py**: aplica filtros por nombre, correo, teléfono y ciudad; consulta los contadores de viajes, reservas y reclamos, y recupera roles.
- **servicio_usuarios_panel.py**: valida la sesión administrativa, aplica paginación, agrupa roles y coordina el resultado.

La respuesta conserva `items`, `total`, `limit` y `offset`, junto con los campos de perfil, contadores, roles y `nombre_confirmado` booleano.

## Resumen del panel

El endpoint de overview ya no ejecuta conteos directamente en el router:

- **router_resumen.py**: conserva GET `/mobile/soporte/admin/overview` y el nombre `admin_overview`.
- **servicio_resumen.py**: exige sesión administrativa, calcula el inicio del día en UTC y coordina la lectura.
- **repositorio_resumen.py**: concentra los conteos de usuarios, viajes, reservas, reclamos, reportes, licencias, métodos de pago, paquetes, eventos y actividad del día.

Las métricas se calculan con la conexión compartida del backend; el servicio no replica datos ni modifica tablas de los dominios consultados.

## Actividad y notificaciones del panel

El historial operativo y el listado de notificaciones se consultan desde un mismo servicio, con SQL centralizado:

- **router_actividad.py**: adapta GET de actividad y notificaciones; no tiene consultas SQL.
- **servicio_actividad_panel.py**: aplica autorización administrativa, paginación y presenta los resultados.
- **repositorio_actividad_panel.py**: une `actividades_usuario` con `actividad_sistema` y consulta notificaciones, incluyendo filtros escapados.
- **utilidades.py**: concentra el escape de búsqueda y los límites de paginación; `base.py` conserva wrappers privados para los routers heredados.

Se mantienen los paths `/mobile/soporte/admin/actividad` y `/mobile/soporte/admin/notificaciones`, sus nombres de operación y la estructura `{items, total, limit, offset}`.

## Moderación de reportes en Soporte

Los reportes pertenecen a Mensajería porque se generan a partir de sus conversaciones y mensajes; Soporte es propietario del proceso de revisión y de la tabla `revisiones_reportes`. Mensajería expone las operaciones de reporte y borrado por la API pública. Soporte consume ese contrato para la limpieza de cuenta y mantiene consultas administrativas de solo lectura sobre el contenido reportado:

- **router_moderacion.py**: adapta GET de reportes y PATCH de revisión, conserva los nombres de operación y delega sin SQL.
- **repositorio_moderacion.py**: consulta reportes con sus mensajes asociados y persiste el estado/nota/revisor de la revisión.
- **servicio_moderacion.py**: valida la sesión administrativa, aplica paginación, coordina la revisión y su evento de auditoría en una sola conexión.
- **presentadores.py**: redacta payloads de ubicación fija/en tiempo real y limita el texto mostrado a 500 caracteres.
- **repositorio_actividad.py**: concentra la escritura común de actividad usada por tickets y moderación.

El módulo de Soporte solo lee el contenido reportado; no crea ni elimina reportes ni altera mensajes o conversaciones. Las revisiones siguen siendo datos propios de Soporte y el contenido de ubicación permanece oculto en la vista administrativa.

## Tickets del módulo Soporte

Los tickets ahora siguen el mismo límite de capas que los módulos de producto:

- **router_tickets.py**: adapta las tres rutas públicas de creación, listado administrativo y actualización; no ejecuta SQL.
- **servicio_tickets.py**: valida la sesión móvil y el correo de la cuenta, aplica la política de administrador, coordina creación, búsqueda, actualización y auditoría.
- **repositorio_tickets.py**: concentra inserciones, filtros escapados, paginación y actualizaciones SQL.
- **presentadores.py**: mantiene el contrato de respuesta del ticket para la app y el panel.
- **api.py**: importa explícitamente los routers por área para poblar el router compartido; el registro no depende de importar antes la fachada `soporte.py`.

Se mantienen los endpoints `POST /mobile/soporte/tickets`, `GET /mobile/soporte/tickets/admin` y `PATCH /mobile/soporte/tickets/admin/{ticket_id}`, con los mismos nombres de operación y códigos HTTP. La autenticación del móvil ocurre antes del rate limit; la inserción del ticket y de su evento de actividad comparte una única transacción.

## Dirección de dependencias

Las dependencias de negocio cruzan dominios únicamente por sus archivos `api.py`. Las composiciones de cada dominio solo agrupan capacidades propias; `composicion_api.py` es la raíz de composición de las rutas de dominio; `app.py` la monta bajo `/mobile` y agrega la infraestructura del proceso. `main.py` queda como fachada de compatibilidad. Notificaciones no depende de dominios de negocio. El paquete `compartido` no se usa como dependencia desde los módulos de negocio. Sus únicas salidas deliberadas hacia los dominios son `compartido.esquema`, raíz de composición del bootstrap, y las fachadas `compartido.esquemas.*`, que reexportan temporalmente los esquemas propietarios para compatibilidad. Ningún dominio puede depender de esos adaptadores; Import Linter lo prohíbe. Import Linter prohíbe las importaciones directas a módulos internos de otro dominio; la fachada `viajes.router_cobro_qr` conserva una excepción temporal y explícita para consumidores antiguos.

Cada módulo concentra el SQL de sus tablas en su repositorio. El panel administrativo puede consultar varios módulos como excepción de lectura documentada, sin apropiarse de sus escrituras.

## Compatibilidad

Los paths, métodos HTTP, esquemas de respuesta, autorización y WebSockets de la app móvil se consideran contratos estables. Cada extracción debe conservar esos contratos y agregar pruebas de regresión antes de mover rutas o casos de uso. Las rutas se mantienen en el mismo proceso FastAPI y no se crean microservicios.

## Siguiente etapa

1. Verificar en CI los nuevos contratos de Import Linter y corregir cualquier importación interna detectada.
2. Completar pruebas de integración de las composiciones y procesos de limpieza.
3. Retirar gradualmente las fachadas globales `main.py`, `viajes.py`, `chat_ubicaciones.py` y `db.py` cuando sus consumidores estén migrados.
4. Extraer los últimos casos de uso extensos de Pagos y Soporte.

## Validación

Desde backend/:

```bash
python -m pip install -r requirements-dev.txt
lint-imports
python -m pytest test_api.py test_modular_app.py test_notificaciones.py test_soporte_modelos.py test_arquitectura_metodos.py test_viajes_estrategias.py test_eventos_modulares.py test_asientos_gestion_modular.py test_roles_modulares.py test_publicacion_modular.py test_busqueda_viajes_modular.py test_mensajeria_modular.py test_pasajeros_guardados_modular.py test_perfiles_publicos_modular.py test_amistades_modulares.py test_eliminacion_cuenta_modular.py test_ubicaciones_chat_modular.py test_trabajador_ubicaciones.py test_estado_viaje_modular.py test_solicitudes_creacion_modular.py test_paradas_modular.py test_seguimiento_modular.py test_cobros_viaje_modular.py test_identidad_repositorios_modulares.py test_metodos_pago_modular.py test_paquetes_operaciones_modulares.py test_checkout_paquetes_modular.py
```

No se considera validada una etapa hasta que las pruebas locales o el CI confirmen ejecución satisfactoria.


## Patrones aplicados en flujos reales

| Patrón | Implementación | Uso |
|---|---|---|
| Strategy | `politicas_roles.py`, `normalizacion_pasajeros.py`, `estrategias_extremos.py` | Políticas y variantes de pasajeros y extremos |
| State | `estados_viaje.py` | Transiciones para publicar, completar, cancelar y finalizar viajes |
| Observer | `compartido/eventos.py`, `notificaciones/observadores.py` | Persistencia de bandeja y envío push como suscriptores independientes |
| Iterator | `compartido/iteradores.py`, `notificaciones/repositorio.py` | Recorrido cursor-based del historial sin cargar toda la consulta |
| Adapter | `compartido/adaptadores.py` | Contrato común para los drivers SQLite y PostgreSQL |

El bus de dominio es síncrono y en proceso. Suscripciones y deduplicación son seguras entre threads; cada publicación toma una instantánea del conjunto de observadores y entrega un payload copiado de solo lectura. Los observadores de persistencia reciben la misma conexión del caso de uso, por lo que escriben dentro de la transacción propietaria. Si un observador falla, la excepción se propaga y la operación puede revertirse. Los observadores no deben ejecutar efectos externos. El push se guarda primero en la outbox dentro de la transacción; el worker lo envía después del commit y trabaja con semántica *at-least-once*. `despues_del_commit` queda reservado para efectos locales no críticos: sus errores se registran y no pueden revertir una transacción ya confirmada. El iterador usa un cursor compuesto por fecha e ID para evitar saltos o repeticiones entre páginas con fechas iguales. La fachada `compartido.persistencia` conserva `conexion`, `inicializar` e `IntegrityError` para no forzar una migración masiva de consumidores.

Las pruebas de patrones, persistencia, Eventos, gestión de asientos, Roles, Publicación, Búsqueda, Mensajería, Pasajeros guardados, Perfiles públicos, Amistades, Eliminación de cuenta, Ubicación compartida, Identidad modular, Pagos, Tickets y Moderación de Soporte verifican transiciones, observadores, paginación, adaptadores, consultas SQL, escrituras, privacidad, contratos de rutas, expiración, confirmación de cuentas, conciliación de pagos y coordinación transaccional.


## Propiedad de las políticas y errores

La autorización de roles pertenece a Identidad porque ese dominio es dueño de las licencias, perfiles de conductor y asignaciones de cuenta. Los casos de uso de Viajes consumen esta capacidad desde identidad.api, pasando la conexión de la transacción activa. La política seleccionada recibe un contexto ya resuelto y no conoce SQL ni FastAPI.

Las estrategias de normalización de pasajeros y resolución de extremos también son independientes del transporte. Devuelven errores del dominio; los composition roots de FastAPI registran los manejadores que convierten esos errores a los mismos contratos HTTP (403, 404 y 422). La antigua política de roles de Viajes se conserva solo como fachada para imports históricos.


## GRASP y principios de diseño aplicados

| Principio | Aplicación en Ruta Compartida | Responsabilidad resultante |
|---|---|---|
| Controller | Los routers HTTP/WebSocket delegan en casos de uso; no ejecutan SQL ni concentran reglas | El caso de uso coordina cada operación de negocio |
| Information Expert | Identidad conoce roles, licencias y perfil del vehículo; Viajes conoce reservas, asientos y estados del viaje | Las reglas viven junto a los datos y conceptos que las justifican |
| High Cohesion | Cada módulo agrupa un dominio y cada capa una clase de responsabilidad | Los cambios quedan acotados al módulo propietario |
| Low Coupling | Los módulos se integran mediante api.py, no mediante repositorios ni casos de uso ajenos | Se reduce el efecto dominó de los cambios |
| Polymorphism / Protected Variations | PoliticaRol, EstrategiaPasajero y EstrategiaExtremo encapsulan comportamientos alternativos | Se agregan variantes sin ampliar condicionales en los routers |
| Pure Fabrication | Repositorios, presentadores y adaptadores encapsulan tareas técnicas que no pertenecen a una entidad del dominio | La lógica de negocio no se mezcla con SQL, formato HTTP o proveedores externos |
| Indirection | Las APIs públicas y los manejadores de errores median entre módulos/dominio y transporte | Los consumidores dependen de contratos estables |
| Creator | Los composition roots construyen la aplicación y componen routers; los registros seleccionan estrategias | La creación y el cableado quedan fuera de las reglas |

Estos límites concretan SRP, OCP y DIP: una clase tiene un motivo principal de cambio, las variantes se incorporan detrás de contratos y las reglas de dominio no conocen FastAPI. No se introducen entidades ni patrones de dominio artificiales. Cada operación de aplicación con coordinación de reglas, persistencia y colaboradores externos se organiza en un gestor-orquestador específico; las estrategias polimórficas se reservan para variaciones reales del dominio.


## Gestores por caso de uso

Los casos de uso con efectos de negocio se coordinan mediante un gestor específico
que actúa como **Controller GRASP**. El adaptador HTTP compone el gestor y le delega
la ejecución; no decide reglas ni invoca directamente funciones internas del caso
de uso. Los gestores reciben sus colaboradores técnicos por constructor para
permitir sustitución en pruebas y composición en otros contextos.

| Operación | Gestor | Responsabilidad principal |
|---|---|---|
| Publicar un viaje | `GestorPublicacionViaje` | Autorizar al conductor y coordinar el alta del viaje, asientos y paradas |
| Buscar viajes | `GestorBusquedaViajes` | Normalizar filtros, consultar y presentar resultados paginados |
| Consultar viajes propios | `GestorViajesDelConductor` | Autorizar y obtener los viajes publicados por el conductor |
| Finalizar un viaje | `GestorFinalizacionViaje` | Aplicar el cambio de estado y cerrar el seguimiento |
| Cancelar un viaje | `GestorCancelacionViaje` | Aplicar cancelaciones relacionadas, notificar y cerrar sesiones |
| Configurar métodos de pago y cobro | `GestorMetodosPago` | Validar finalidad/rol y coordinar altas, selección principal y baja |
| Cobrar asientos de un viaje | `GestorCobrosViaje` | Autorizar al conductor, generar QR y confirmar cada asiento de forma idempotente |
| Gestionar seña de paquetes | `GestorCheckoutPaquetes` | Crear preferencias, validar webhooks firmados y conciliar pagos aprobados |
| Gestionar paquetes y envíos | `GestorPaquetes` | Solicitar, listar, transicionar y cancelar paquetes coordinando roles y notificaciones |
| Enviar y entregar mensajes | `GestorMensajes` | Autorizar el canal, asegurar reintentos idempotentes, persistir y notificar entrega |
| Consultar conversaciones y lecturas | `GestorConversaciones` | Listar chats, paginar mensajes, marcar lecturas y notificar al participante |
| Gestionar adjuntos de chat | `GestorAdjuntosChat` | Validar permisos, cargar archivos privados, persistir mensajes y registrar reportes |
| Administrar asientos | `GestorGestionAsientos` | Bloquear el viaje, validar selecciones y recalcular disponibilidad |
| Gestionar paradas | `GestorParadas` | Consultar, agregar, actualizar y eliminar paradas, coordinando permisos y notificaciones |
| Gestionar seguimiento GPS | `GestorSeguimientoViaje` | Autorizar participantes, iniciar el seguimiento, actualizar posiciones y componer ETA |

Las funciones públicas anteriores se conservan temporalmente como fachadas de
compatibilidad y delegan en su gestor. Los routers, en cambio, reciben gestores
opcionales en `crear_router`, lo que permite inyectar dobles de prueba o políticas
alternativas sin modificar el adaptador HTTP. El patrón se extiende de forma
incremental al resto de operaciones y módulos, evitando crear clases vacías que
solo cambien el nombre de una función.



## Raíz de composición única

composicion_api.py es la única raíz de composición de los routers funcionales del backend:

- crear_router_api() reúne los routers canónicos de Identidad, Viajes, Pagos, Mensajería, Social, Historial, Notificaciones y Observabilidad en un APIRouter.
- registrar_manejadores_api() instala los adaptadores HTTP de errores de los dominios; los casos de uso continúan independientes de FastAPI.
- app.py monta ese router bajo /mobile y agrega en la misma aplicación el webhook externo, Soporte, salud e infraestructura.
- main.py conserva una aplicación de compatibilidad para pruebas e imports históricos, pero usa la misma raíz. No es una dependencia de la aplicación productiva.

La raíz puede recibir una dependencia de usuario alternativa para pruebas o integración. Los módulos siguen recibiendo únicamente el contrato de autenticación que necesitan; no acceden al contenedor ni a la aplicación global.

**Regla:** los módulos declaran capacidades y routers; solo composicion_api decide cuáles se montan en la API principal. app.py decide prefijos e infraestructura del proceso, no vuelve a enumerar routers de negocio.
La raíz composicion_api.py vive fuera de modulos/ deliberadamente: es una capa externa que apunta hacia los módulos y no un módulo de negocio más. La regla Import Linter prohíbe que cualquier módulo importe esa raíz, evitando dependencias de vuelta hacia la composición.

## Propiedad de esquemas y migraciones

Las definiciones de tablas, índices y migraciones pertenecen al módulo que posee los datos:

- `modulos.identidad.persistencia.esquema`: usuarios, credenciales, roles, sesiones y licencias.
- `modulos.viajes.persistencia.esquema`: eventos, viajes, pasajeros guardados, solicitudes de reserva y publicadas, seguimiento, paradas y calificaciones.
- `modulos.pagos.persistencia.esquema`: métodos de pago, paquetes y conciliación de señas.
- `modulos.mensajeria.persistencia.esquema`: conversaciones, mensajes, reportes de mensajes y ubicaciones compartidas.
- `modulos.social.persistencia.esquema`: amistades, invitaciones y bloqueos.
- `modulos.notificaciones.persistencia.esquema`: bandeja, actividad, tokens push y outbox.
- `modulos.soporte.persistencia.esquema`: tickets, historial de tickets, actividad administrativa y revisiones de reportes.

`compartido.esquema` conserva únicamente el orden de inicialización de los esquemas de producto dentro de una sola conexión/transacción. En producción, `migrate.py` inicializa el esquema común, el esquema administrativo de Soporte y las tablas de seguridad en un proceso único antes de arrancar FastAPI. El lifespan de la API productiva solo valida la presencia del esquema y no ejecuta DDL ni re-cifrado. Desarrollo y tests conservan la inicialización automática para entornos efímeros. No contiene DDL ni migraciones de negocio. Las rutas antiguas bajo `compartido.esquemas.*` se mantienen como fachadas de reexportación para consumidores heredados; no deben recibir nuevas definiciones ni lógica. Import Linter impide que los módulos dependan de esas fachadas o de la raíz de bootstrap.

La propiedad de tablas no significa que cada operación deba abrir una conexión distinta: los casos de uso siguen pasando la misma conexión activa a las APIs públicas que participan en una operación, para que sus escrituras confirmen o reviertan juntas.


## Consistencia transaccional y eventos

- Un caso de uso abre una única unidad transaccional mediante `compartido.persistencia.conexion()`.
- Los módulos colaboradores reciben esa conexión; no deben abrir otra conexión para completar la misma operación.
- Los eventos de dominio síncronos coordinan observadores que necesitan escribir dentro de esa misma transacción.
- Un error de persistencia de un observador debe propagarse: la operación completa se revierte.
- Los efectos remotos o no transaccionales se ejecutan después del commit. Si deben sobrevivir a una caída del proceso, se registran en una outbox persistente y se procesan con reintentos.
- Los callbacks `despues_del_commit` son best-effort y no sustituyen una outbox durable.

Esta separación evita mantener una transacción abierta durante llamadas HTTP a proveedores externos y evita confirmar un cambio de negocio sin guardar la intención durable de notificar.


## Consistencia entre cancelaciones y señas

La confirmación de una seña y la cancelación de un paquete comparten el bloqueo
transaccional `paquete:{id}`. La cancelación masiva al cerrar un viaje adquiere
el mismo bloqueo por cada paquete, en orden estable, y vuelve a comprobar su
estado antes de modificarlo. Así, ambas operaciones se serializan y ninguna
puede descartar un pago aprobado por haber observado un estado anterior.

Un webhook aprobado se registra incluso si el paquete ya quedó cancelado: el
estado del envío permanece `cancelado`, mientras que `estado_pago_sena`,
`pago_sena_id` y la auditoría conservan el cobro. La conciliación manual
también revisa paquetes cancelados. Se mantiene el comportamiento vigente de
derivar estos casos a Soporte; no se ejecutan reembolsos automáticos sin una
política explícita de negocio.

## Límites de escritura entre agregados

La propiedad de una tabla se asigna al módulo que coordina su ciclo de vida y expone los comandos de escritura:

- La libreta `pasajeros_guardados` pertenece a Viajes, que define sus migraciones, reglas, repositorio y casos de uso. Social ya no crea esa tabla.
- `reportes_mensajes` pertenece a Mensajería, que valida la conversación y el mensaje y ejecuta su alta y limpieza. Soporte mantiene la revisión administrativa en `revisiones_reportes` y solo consulta los reportes a través de su modelo de lectura.
- La limpieza transversal de cuenta conserva una única conexión; el adaptador de Soporte delega el borrado de reportes en la API pública de Mensajería.

`soporte.base` conserva la fachada de inicialización del panel, pero el DDL y las migraciones administrativas viven en `soporte.persistencia.esquema`.

Los módulos consumidores no deben ejecutar escrituras SQL sobre tablas ajenas. Las lecturas transversales del panel administrativo son excepciones explícitas y de solo lectura; las escrituras siempre se delegan al propietario mediante su API pública.


## Contratos de escritura entre módulos

Toda escritura SQL debe ejecutarse desde el módulo propietario de la tabla. Los consumidores coordinan la operación desde sus casos de uso y pasan la conexión activa a los comandos públicos del propietario:

- Mensajería reúne las referencias de mensajes y sesiones de ubicación; Notificaciones actualiza su propia bandeja mediante `marcar_referencias_leidas`.
- Viajes construye la actividad que desea registrar; Notificaciones persiste `actividades_usuario` dentro de la transacción que Viajes ya abrió.
- Viajes coordina la cancelación del viaje y las reservas; Pagos expone la consulta de paquetes pendientes y cancela los envíos vinculados al viaje, devolviendo sus destinatarios para las notificaciones.

Las fachadas históricas que se conservan delegan en la API pública propietaria. La regla automatizada de contratos de escritura compara los comandos SQL de cada módulo con el dueño declarado por su DDL y rechaza escrituras literales desde otro dominio.
