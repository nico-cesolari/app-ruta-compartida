<!-- Archivo: docs/backend/estructura-del-backend.md -->
# Estructura del backend

## Objetivo

El backend se organiza como un monolito modular: una sola aplicación y un solo despliegue, con límites claros entre dominios. Cada módulo es responsable de sus reglas y de la persistencia de sus propios datos. Los módulos se comunican mediante sus fachadas `api.py`, no importando implementaciones internas de otros dominios.

Esta estructura se migra de forma incremental. No se mueven archivos en bloque si eso obliga a romper imports históricos, contratos HTTP, procesos auxiliares o scripts operativos.

## Mapa de carpetas

```text
backend/
├── app.py / main.py              # composición y arranque HTTP
├── lifespan.py                   # inicio y cierre de recursos
├── worker.py                     # proceso trabajador
├── compartido/                   # infraestructura transversal, sin reglas de negocio
│   ├── persistencia.py           # fachada estable de acceso a datos
│   ├── adaptadores.py            # adaptadores SQLite/PostgreSQL
│   ├── eventos.py                # eventos internos
│   └── esquemas/                 # esquema y utilidades compartidas
├── modulos/                      # dominios del negocio
│   ├── identidad/
│   ├── viajes/
│   ├── pagos/
│   ├── mensajeria/
│   ├── social/
│   ├── soporte/
│   ├── notificaciones/
│   ├── historial/
│   └── observabilidad/
├── semillas/                     # datos iniciales y de demostración
├── migraciones/                  # destino de scripts de evolución del esquema
├── tests/                        # destino de las pruebas automatizadas
└── requirements*.txt             # dependencias de ejecución y desarrollo
```

Los archivos de entrada actuales y las pruebas que todavía están en la raíz se mantienen durante la transición. No se deben borrar ni mover hasta actualizar todos sus consumidores y las rutas de ejecución de CI y scripts operativos.

## Estructura interna estándar de cada módulo

A medida que se extraen capacidades, cada dominio adopta esta organización:

```text
<dominio>/
├── api.py                # contratos públicos consumidos por otros dominios
├── composicion.py        # reúne únicamente las capacidades del dominio
├── rutas/                # adaptadores HTTP/WebSocket; sin SQL ni reglas de negocio
├── casos_uso/            # coordinación de operaciones y transacciones
├── persistencia/         # consultas, escrituras y acceso a datos del dominio
├── politicas/            # reglas puras; sin FastAPI ni persistencia
├── modelos/              # modelos y validaciones de entrada/dominio
└── integraciones/        # proveedores externos y adaptadores específicos
```

No se crean carpetas vacías para aparentar una separación. Se incorpora cada subpaquete cuando existe una responsabilidad real que mover. Los módulos pequeños pueden conservar temporalmente sus archivos en la raíz del dominio.

## Esquema común de persistencia

La persistencia se administra con un único esquema de trabajo en todo el monolito:

1. **Conexión y transacción:** los casos de uso obtienen una conexión mediante `compartido.persistencia.conexion()`. La fachada selecciona SQLite o PostgreSQL y administra commit, rollback y efectos posteriores al commit.
2. **Adaptadores:** `compartido.adaptadores` implementa el contrato de conexión para cada motor. El dominio no elige el motor ni crea conexiones directamente.
3. **Acceso a datos:** cada dominio concentra sus consultas y escrituras en `<dominio>/persistencia/`. Esa capa recibe o abre conexiones usando la fachada compartida; no contiene reglas de negocio ni efectos HTTP.
4. **Definición del esquema:** cada dominio es dueño de los constructores/migraciones de sus tablas dentro de `compartido/esquemas/<dominio>.py` mientras se completa la transición. `compartido.esquema` solo los ejecuta en un orden central y dentro de una conexión/transacción.
5. **Consistencia:** las operaciones que modifican varias tablas usan la misma conexión y transacción. No se confirma parcialmente una operación de negocio.
6. **Evolución:** los cambios de tablas deben ser incrementales, repetibles y compatibles con bases ya existentes. No se modifica el esquema desde rutas ni desde casos de uso.

El esquema de base de datos y el código que consulta sus tablas son responsabilidades relacionadas, pero distintas: `compartido/esquemas/` define y evoluciona tablas; `<dominio>/persistencia/` ejecuta las lecturas y escrituras del dominio.

## Responsabilidad de cada capa

| Capa | Puede hacer | No debe hacer |
|---|---|---|
| `rutas/` | Validar transporte, autenticación HTTP y traducir errores | Ejecutar SQL o decidir reglas del negocio |
| `casos_uso/` | Coordinar políticas, persistencia y transacciones | Exponer detalles internos a otros dominios |
| `persistencia/` | Leer y escribir datos del propio dominio; participar en la transacción recibida | Enviar HTTP/push o decidir reglas de negocio |
| `politicas/` | Validar reglas y calcular decisiones determinísticas | Importar FastAPI, abrir conexiones o modificar datos |
| `modelos/` | Definir estructuras y validaciones | Coordinar operaciones o acceder a servicios externos |
| `integraciones/` | Encapsular SDKs y protocolos externos | Ser importadas directamente por otros dominios |
| `api.py` | Publicar funciones estables para otros dominios | Reexportar indiscriminadamente toda la implementación |

## Convenciones

1. Los nombres de carpetas y archivos describen una responsabilidad concreta y se mantienen en español.
2. La carpeta `persistencia/` de un dominio es la única responsable de leer y escribir sus tablas, salvo operaciones transversales documentadas que reciben una conexión compartida.
3. Las dependencias entre dominios pasan por `<dominio>.api`.
4. Las políticas puras no dependen de FastAPI, SQL, proveedores ni estado global mutable.
5. Las rutas conservan paths, métodos HTTP, nombres OpenAPI, esquemas y códigos de respuesta existentes.
6. Los cambios de esquema deben ser repetibles y compatibles con instalaciones existentes.
7. Las operaciones que abarcan varias áreas de persistencia comparten una única conexión y transacción; no se anidan transacciones independientes.
8. Los módulos no arrancan workers ni realizan operaciones de red al importarse.
9. Las fachadas de compatibilidad se mantienen mientras existan consumidores; se eliminan en una etapa separada y comprobada.
10. Cada extracción incorpora pruebas de la nueva ubicación y, cuando corresponda, de la fachada anterior.

## Estado de la migración

- `modulos/` ya contiene los dominios principales.
- `compartido/` concentra persistencia, adaptadores, eventos y almacenamiento reutilizable.
- Identidad separa adaptadores HTTP en `identidad/rutas/`: `autenticacion.py`, `correo.py`, `oauth.py` y `perfil.py`. `main.py` compone desde esa ubicación y los `router_*.py` históricos son fachadas compatibles. Los casos de uso viven en `identidad/casos_uso/`: `sesiones.py`, `oauth.py`, `autenticacion_correo.py`, `perfil.py` y `eliminacion_cuenta.py`. La evaluación determinística está en `identidad/politicas/` (`oauth.py`, `sesiones.py`, `licencias.py`); la llamada al analizador externo está en `identidad/integraciones/analisis_licencia.py`. El acceso a datos permanece en `identidad/persistencia/` (`cuentas.py`, `credenciales.py`, `licencias.py`, `perfiles.py`, `registros.py`, `roles.py`, `sesiones.py`). Los `servicio_*.py` históricos son fachadas probadas. La eliminación de cuenta coordina dominios solo por sus APIs públicas y mantiene una única transacción.
- Viajes concentra sus operaciones en `viajes/casos_uso/` (14 capacidades), sus adaptadores en `viajes/rutas/` (18 módulos HTTP/WebSocket), su SQL en `viajes/persistencia/` (17 módulos) y sus reglas puras en `viajes/politicas_solapamiento.py`. El composition root monta únicamente las rutas canónicas y cada adaptador delega en casos de uso; la prueba de arquitectura comprueba que ninguna ruta ejecute SQL. Los `servicio_*.py` históricos son aliases de módulo —no copias— y una prueba verifica la identidad de los 14 pares para conservar imports y monkeypatch antiguos. Los `router_*.py` históricos también son aliases de las 18 rutas canónicas. Los `repositorio_*.py` históricos siguen como fachadas de persistencia y se comprueban por separado.
- Pagos separa sus adaptadores HTTP en `pagos/rutas/` (`checkout_paquetes.py`, `cobro_viaje.py`, `metodos.py`, `paquetes.py` y `paquetes_operaciones.py`) y sus operaciones en `pagos/casos_uso/` (`checkout_paquetes.py`, `cobros_viaje.py`, `metodos_pago.py` y `paquetes.py`). La persistencia continúa en `pagos/persistencia/`, separada por agregado. Los `router_*.py` y `servicio_*.py` anteriores son alias de compatibilidad verificados por pruebas; las reglas puras siguen en `politicas_*.py`.
- Soporte separa adaptadores HTTP en `soporte/rutas/` y coordinación en `soporte/casos_uso/`; los `router_*.py` y `servicio_*.py` históricos son alias compatibles. La capa de persistencia permanece en `soporte/persistencia/` con módulos para tickets, moderación y consultas del panel. `soporte.api` carga los routers canónicos sobre el router compartido del panel. Las pruebas verifican las fachadas y el contrato HTTP; las transiciones y el historial de tickets se mantienen bajo la misma transacción.
- Mensajería separa `mensajeria/rutas/` (REST y WebSocket) de `mensajeria/casos_uso/` (adjuntos, conversaciones, mensajes, ubicaciones y conexiones WebSocket). `rutas/composicion.py` es el composition root de transporte y `main.py` lo consume. La persistencia queda en `mensajeria/persistencia/`; el esquema se administra desde `compartido/esquemas/mensajeria.py`. Storage y el hub en tiempo real permanecen fuera de persistencia. Los `router_*.py`, `servicio_*.py` y `adjuntos.py` históricos siguen como fachadas probadas.
- Social concentra la coordinación de negocio en `social/casos_uso/`: `amistades.py`, `bloqueos.py`, `conversaciones_amigos.py` y `perfiles_publicos.py`. Las rutas y la API pública consumen esta ubicación. Los `servicio_*.py` históricos permanecen como fachadas; una prueba comprueba sus exports. Las llamadas internas entre casos de uso no pasan por `social.api`, que queda reservada para integraciones externas.
- Social separa sus adaptadores HTTP en `social/rutas/` (`router.py`, `amistades.py`, `bloqueos.py`, `invitaciones.py` y `perfiles_publicos.py`). `composicion.py` usa esa ubicación canónica y los `router_*.py` históricos permanecen como fachadas, cubiertas por una prueba de compatibilidad.
- Social concentra las consultas y escrituras en `social/persistencia/`: `amistades.py`, `bloqueos.py` y `perfiles_publicos.py`. Los casos de uso de amistades, invitaciones, bloqueos, conversaciones de amigos y perfiles públicos consumen esta ubicación. Los módulos históricos `repositorio_*.py` siguen como fachadas y conservan las constantes SQL públicas; una prueba valida la compatibilidad.
- Notificaciones adopta `notificaciones/rutas/` para sus adaptadores HTTP y `notificaciones/casos_uso/` para los casos `bandeja.py` y `notificar.py`. La persistencia de la bandeja/tokens y de la outbox permanece separada en `notificaciones/persistencia/`. El worker mantiene el envío push fuera de persistencia; la bandeja y la outbox se escriben en la misma transacción del evento. Los `router.py` y `servicio*.py` anteriores permanecen como fachadas temporales y se validan con pruebas de compatibilidad.
- Historial separa la coordinación transversal en `historial/casos_uso/limpiar.py` de su adaptador HTTP en `historial/rutas/router.py`. `historial/api.py` publica el caso de uso y los archivos de raíz se conservan como fachadas temporales; una prueba valida el contrato HTTP y la compatibilidad.
- Observabilidad permanece intencionalmente pequeña: `middleware_request_id.py` es el adaptador ASGI de correlación, `router_health.py` expone liveness/readiness y `servicio_health.py` verifica la dependencia SQL. No se agregan subcarpetas sin responsabilidades adicionales reales.
- Los tests siguen en la raíz por compatibilidad con los comandos actuales de CI; su traslado a `tests/` requiere actualizar descubrimiento, configuración, imports y comandos de validación en una única etapa coordinada.
- Los scripts de migración y arranque siguen en sus ubicaciones actuales hasta identificar y actualizar todos sus puntos de invocación.

## Orden de migración

1. Extraer responsabilidades dentro de cada dominio y crear subpaquetes solo cuando tengan contenido real.
2. Mantener fachadas de importación durante el período de compatibilidad.
3. Actualizar pruebas y reglas de Import Linter para impedir dependencias internas entre dominios.
4. Mover tests y herramientas operativas en cambios específicos, actualizando CI y los scripts de validación en el mismo cambio.
5. Retirar fachadas antiguas únicamente cuando no queden consumidores.
6. Verificar todos los tests, Import Linter, arranque de API y workers antes de considerar cerrada cada etapa.

La estructura final no debe alterar el contrato de la app móvil ni convertir el monolito en microservicios.


## Raíz de composición HTTP

backend/composicion_api.py reúne una sola vez los routers canónicos y los manejadores HTTP de errores. app.py aplica los prefijos y agrega infraestructura/despliegue; main.py queda como fachada de compatibilidad que reutiliza la misma composición. No se deben montar rutas de negocio desde main.app.router ni duplicar el catálogo de módulos en el punto de entrada.