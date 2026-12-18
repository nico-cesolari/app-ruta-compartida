<!-- Archivo: docs/producto/especificacion-funcional-y-tecnica.md -->
# Especificación funcional y técnica — Ruta Compartida

> **Nota sobre el alcance de este ZIP:** este documento conserva requisitos y decisiones históricas del producto. El paquete entregado aquí incluye únicamente la app móvil y su backend; no contiene el frontend web ni el panel administrativo web mencionados en secciones históricas.

> **Estado:** documento vivo — versión inicial  
> **Última revisión:** 2026-11-22  
> **Producto:** Ruta Compartida  
> **Repositorio:** https://github.com/nico-cesolari/ruta-compartida  
> **Idioma del producto:** español rioplatense (voseo)  
> **Ámbito:** aplicación móvil, API backend y panel administrativo interno.

---

## 1. Propósito y convenciones

Este documento describe el comportamiento esperado del producto y la arquitectura que lo implementa. Es la referencia compartida entre producto, diseño, desarrollo y pruebas.

No reemplaza al código ni a los contratos ejecutables. Cuando exista una discrepancia, se debe:
1. Identificar si el documento o la implementación quedó desactualizado.
2. Revisar el comportamiento acordado y los tests.
3. Corregir la fuente que corresponda.
4. Actualizar este documento en el mismo cambio que modifica el comportamiento.

### 1.1 Estado de certeza

Cada definición debe interpretarse según su origen:

- **[IMPLEMENTADO]**: existe evidencia en la estructura, documentación o código inspeccionado del repositorio.
- **[ACORDADO]**: decisión de producto expresada durante el diseño del proyecto.
- **[PROPUESTO]**: recomendación que todavía requiere validación funcional.
- **[PENDIENTE]**: falta inspección del código o decisión explícita; no debe asumirse como comportamiento vigente.

La presencia de un caso de uso en este documento no significa por sí sola que esté terminado.

### 1.2 Identificadores

- Requisitos: `RF-XXX` (funcionales), `RNF-XXX` (no funcionales).
- Actores: `ACT-XXX`.
- Casos de uso: `CU-XXX`.
- Reglas: `RN-XXX`.
- Entidades: `ENT-XXX`.
- Pruebas: `TST-XXX`.

**Trazabilidad de reglas en el código:** toda condición que aplique una regla de negocio debe llevar un comentario inmediatamente encima de la primera línea de la condición: `# RN-XXX: descripción` en Python o `// RN-XXX: descripción` en TypeScript. El identificador debe coincidir con este catálogo. Cuando la misma regla se valide en cliente y servidor, ambos deben usar el mismo RN; el comentario del cliente debe indicar que es una validación de experiencia de usuario y que el backend vuelve a validarla. No se etiquetan comprobaciones puramente técnicas (por ejemplo, valores nulos internos o manejo de errores) como si fueran reglas de negocio.

- **Trazabilidad de casos de uso:** cada caso de uso implementado debe identificarse exactamente una vez en el método principal de la capa de aplicación que coordina su ejecución. El comentario `# CU-XXX: descripción` se coloca inmediatamente encima de la declaración del método (`def` o `async def`) en Python. No se repite el mismo CU en validadores, repositorios ni métodos auxiliares. Si un caso de uso comprende varias acciones, se anota el método de entrada representativo y se documentan sus delegaciones en la matriz de trazabilidad. Un caso pendiente o sin implementación verificable no debe recibir una anotación de implementación.

---

## 2. Visión del producto

Ruta Compartida es una plataforma de viajes compartidos orientada inicialmente al mercado argentino. Permite conectar personas que ofrecen un trayecto en vehículo con personas que necesitan trasladarse, y acompañar el ciclo de vida del viaje mediante reservas, comunicación, seguimiento, cobros y herramientas de confianza.

La experiencia principal se concentra en una aplicación móvil. Un mismo usuario puede participar como pasajero y, cuando cumple los requisitos correspondientes, también como conductor.

### 2.1 Problema que resuelve

- Facilitar el descubrimiento de viajes entre localidades.
- Permitir que un conductor publique asientos disponibles y gestione solicitudes.
- Permitir que un pasajero encuentre, solicite y gestione un lugar.
- Dar herramientas de coordinación y comunicación antes y durante el viaje.
- Facilitar el seguimiento, la liquidación de importes y la confianza entre participantes.
- Dar al equipo operador herramientas internas para supervisar la actividad y atender reclamos.

### 2.2 Objetivos del producto

1. Que publicar o encontrar un viaje sea simple y comprensible.
2. Que los estados de viajes y reservas sean inequívocos.
3. Que pasajeros y conductores sepan qué acción deben realizar a continuación.
4. Que los importes se entiendan por pasajero y no se mezclen indebidamente.
5. Que la comunicación y las notificaciones acompañen los cambios relevantes.
6. Que el producto sea confiable, accesible, consistente y mantenible.
7. Que la lógica de negocio tenga una única fuente de verdad en el backend.

### 2.3 Fuera de alcance conocido

- **[IMPLEMENTADO]** No existe una web pública de reservas o búsqueda: la web del repositorio es un panel administrativo interno.
- **[IMPLEMENTADO]** Los reclamos de usuarios se crean desde la aplicación móvil; el panel interno los administra.
- **[IMPLEMENTADO]** La API se despliega como un único proceso FastAPI modular, no como microservicios ni como gateways independientes.
- **[PENDIENTE]** Definir si en futuras etapas habrá aplicación web pública para pasajeros/conductores.

---

## 3. Actores del sistema

### ACT-001 — Visitante / persona no autenticada

Persona que todavía no inició sesión.

**Objetivos**
- Acceder al registro o inicio de sesión.
- Conocer las opciones de autenticación disponibles.

**Límites**
- No debe poder ejecutar operaciones privadas ni consultar información personal de otros usuarios.
- **[ACORDADO]** No se ofrece exploración de viajes como invitado.

### ACT-002 — Usuario autenticado

Identidad con sesión válida dentro de la aplicación.

**Objetivos**
- Administrar su perfil.
- Consultar la aplicación según sus permisos.
- Comunicarse y recibir notificaciones.
- Participar en viajes en los roles que tenga habilitados.

### ACT-003 — Pasajero

Usuario que busca trasladarse y solicita una o más plazas en un viaje.

**Objetivos**
- Buscar viajes por origen, destino y criterios de filtrado.
- Consultar detalles del viaje y del conductor.
- Solicitar una reserva.
- Consultar y gestionar sus reservas.
- Comunicarse con los participantes.
- Consultar importes y estado de pago que le correspondan.
- Calificar o reportar cuando la funcionalidad y las condiciones lo permitan.

### ACT-004 — Conductor

Usuario habilitado para ofrecer viajes.

**Objetivos**
- Completar los requisitos para habilitar el rol.
- Publicar viajes.
- Definir trayecto, fecha, horario, vehículo, plazas y condiciones.
- Administrar solicitudes y pasajeros.
- Realizar el seguimiento del viaje.
- Generar mecanismos de cobro y consultar el estado de cada pasajero.
- Comunicarse con los participantes.

**Restricción**
- No debe poder publicar ni operar como conductor si su rol no está habilitado o si existe una restricción aplicable.

### ACT-005 — Administrador / equipo de soporte

Personal autorizado que utiliza el panel web interno.

**Objetivos**
- Consultar indicadores y actividad.
- Consultar usuarios, viajes, reservas, reportes, reclamos, pagos, paquetes, eventos y calificaciones.
- Gestionar el estado, prioridad y notas internas de reclamos.

**Límites conocidos**
- **[IMPLEMENTADO]** El panel no cancela viajes ni reservas y no bloquea cuentas en la fase documentada.
- Debe acceder con credenciales administrativas y permisos restringidos.

### ACT-006 — Proveedor de identidad

Proveedor externo de autenticación, por ejemplo Apple o Google.

**Responsabilidad**
- Participar en la autenticación y entregar una identidad verificable según el flujo configurado.

### ACT-007 — Mercado Pago

Proveedor externo de pagos.

**Responsabilidad**
- Procesar operaciones de checkout según la integración habilitada.
- Enviar notificaciones de cambios mediante webhook al backend.

### ACT-008 — Servicio de notificaciones push

Infraestructura de entrega de notificaciones a dispositivos.

**Responsabilidad**
- Transportar avisos que el backend haya generado y autorizado.
- No es fuente de verdad del estado de viajes o reservas.

### ACT-009 — Servicios de mapas y ubicación

Servicios del sistema operativo o proveedores cartográficos.

**Responsabilidad**
- Proveer ubicación, mapas, rutas o representación geográfica cuando el usuario otorgue permisos.
- No reemplazan la validación de negocio del backend.

---

## 4. Matriz general de permisos

La siguiente matriz es una guía funcional. Los permisos concretos deben verificarse contra las dependencias de autorización del backend.

| Capacidad | Visitante | Pasajero | Conductor | Administrador |
|---|---:|---:|---:|---:|
| Registrarse / iniciar sesión | Sí | Sí | Sí | Acceso separado |
| Consultar viajes | No* | Sí | Sí | Sí |
| Solicitar reserva | No | Sí | Según reglas | Consulta |
| Publicar viaje | No | No** | Sí | Consulta |
| Gestionar solicitudes | No | No | Sí | Consulta |
| Enviar mensajes | No | Según participación | Según participación | Reportes/contexto limitado |
| Seguir viaje | No | Según participación | Sí | Consulta limitada |
| Gestionar cobros | No | Según operación | Según operación | Consulta |
| Crear reclamo | No | Sí | Sí | No aplica |
| Administrar reclamos | No | No | No | Sí |
| Administrar roles | No | Según flujo de habilitación | Según flujo | Consulta conocida |

* No existe modo invitado acordado.  
** Un usuario puede reunir ambos roles; la tabla representa la capacidad, no una cuenta excluyente.

---

## 5. Requisitos funcionales

### Identidad y acceso

- **RF-001 [IMPLEMENTADO]** La aplicación permite autenticación mediante credenciales y proveedores configurados.
- **RF-002 [ACORDADO]** El acceso por correo electrónico es el camino principal.
- **RF-003 [ACORDADO]** Google se presenta por encima de Apple en el orden visual de proveedores.
- **RF-004 [ACORDADO]** No se permite explorar como invitado.
- **RF-005 [IMPLEMENTADO]** El backend administra identidad, sesión, perfil y roles.
- **RF-006 [PENDIENTE]** Documentar con precisión recuperación de contraseña, verificación de correo, cierre de sesiones y revocación de tokens.

### Perfil y roles

- **RF-010 [IMPLEMENTADO]** El usuario dispone de un perfil.
- **RF-011 [IMPLEMENTADO]** Existe un flujo de habilitación del rol conductor.
- **RF-012 [PENDIENTE]** Especificar requisitos documentales, revisión, rechazo, vencimiento y reintento de la habilitación.
- **RF-013 [ACORDADO]** La navegación mantiene cuatro destinos principales para ambos roles: Viajes, Mis reservas/Mis viajes, Mensajes y Mi perfil.

### Descubrimiento y publicación de viajes

- **RF-020 [IMPLEMENTADO]** Los usuarios pueden consultar viajes disponibles desde la app.
- **RF-021 [ACORDADO]** La búsqueda permite indicar origen y destino.
- **RF-022 [ACORDADO]** Los filtros adicionales se presentan antes de los campos Desde y Hasta.
- **RF-023 [ACORDADO]** Las búsquedas recientes deben ser compactas y estar próximas al área de búsqueda.
- **RF-024 [ACORDADO]** La pantalla principal prioriza: Encontrá tu viaje, Viajes cercanos (mapa), Viajes disponibles y Eventos.
- **RF-025 [ACORDADO]** Al seleccionar una localidad, se muestra el nombre de la localidad sin información redundante.
- **RF-026 [IMPLEMENTADO]** El conductor puede publicar viajes.
- **RF-027 [PENDIENTE]** Especificar todos los campos obligatorios, reglas de edición, publicación, duplicados y cancelación.

### Reservas

- **RF-030 [IMPLEMENTADO]** Existe un caso de uso móvil para enviar solicitudes de reserva y un contrato de validación.
- **RF-031 [IMPLEMENTADO]** El dominio contempla una máquina de estados de reservas.
- **RF-032 [PENDIENTE]** Documentar los estados exactos y las transiciones permitidas desde el código.
- **RF-033 [PENDIENTE]** Definir políticas de vencimiento, cancelación, no presentación y reembolso.
- **RF-034 [ACORDADO]** La información económica debe ser clara y desglosada por pasajero; no debe existir un total global ambiguo que sustituya el importe individual que corresponde abonar a cada pasajero.

### Comunicación y seguimiento

- **RF-040 [IMPLEMENTADO]** Existe un módulo de mensajería con conversaciones, mensajes, adjuntos y ubicación compartida.
- **RF-041 [IMPLEMENTADO]** El módulo de mensajería contempla conexión en tiempo real y eventos tipados en el cliente.
- **RF-042 [IMPLEMENTADO]** Existe seguimiento de viajes.
- **RF-043 [PENDIENTE]** Definir frecuencia, precisión, retención y visibilidad de la ubicación compartida.
- **RF-044 [PENDIENTE]** Definir reglas de acceso al chat antes, durante y después de un viaje.

### Pagos y paquetes

- **RF-050 [IMPLEMENTADO]** Existe un módulo de pagos con métodos, checkout y webhooks.
- **RF-051 [IMPLEMENTADO]** El backend expone un webhook de Mercado Pago fuera del prefijo móvil.
- **RF-052 [IMPLEMENTADO]** Existe funcionalidad de paquetes/envíos y solicitudes asociadas.
- **RF-053 [ACORDADO]** El flujo de cobro del conductor contempla importes individualizados por pasajero.
- **RF-054 [PENDIENTE]** Documentar conciliación, estados de pago, idempotencia, devoluciones, comisiones y tratamiento de fallos del proveedor.
- **RF-055 [PENDIENTE]** Especificar si cada pasajero paga individualmente o si el conductor puede seleccionar un cobro conjunto, y qué significa cada alternativa en términos contables.

### Notificaciones, confianza y soporte

- **RF-060 [IMPLEMENTADO]** Existe un módulo de notificaciones y una bandeja de avisos.
- **RF-061 [PENDIENTE]** Verificar y documentar el circuito completo de push: permisos, registro de token, envío, reintentos y bajas.
- **RF-062 [IMPLEMENTADO]** Existen funcionalidades sociales de amistades, invitaciones y bloqueos.
- **RF-063 [IMPLEMENTADO]** El usuario puede generar reclamos desde Ayuda y soporte en la app.
- **RF-064 [IMPLEMENTADO]** El equipo puede administrar reclamos desde el panel interno.
- **RF-065 [IMPLEMENTADO]** Hay reportes de mensajes y herramientas internas de consulta.
- **RF-066 [PENDIENTE]** Especificar moderación, bloqueo, apelaciones, denuncias y criterios de suspensión.

---

## 6. Casos de uso

Los casos siguientes describen el objetivo y el flujo esperado a nivel funcional. Los pasos marcados como pendientes requieren contrastarse con la implementación.

### CU-001 — Registrarse o iniciar sesión

- **Actor principal:** ACT-001.
- **Objetivo:** obtener una sesión autenticada.
- **Precondiciones:** aplicación instalada y conectividad disponible.
- **Disparador:** la persona abre la aplicación o selecciona iniciar sesión.

**Flujo principal**
1. La persona accede a la pantalla de autenticación.
2. Elige correo y contraseña o un proveedor habilitado.
3. La aplicación valida los datos básicos.
4. El backend verifica credenciales o identidad del proveedor.
5. Se establece la sesión.
6. La aplicación recupera el perfil y presenta la navegación correspondiente.

**Alternativas y excepciones**
- Credenciales incorrectas: informar el error sin revelar si una cuenta existe.
- Proveedor cancelado: volver al acceso sin crear una sesión.
- Servicio no disponible: mostrar un error recuperable.
- Cuenta existente vinculada a otro proveedor: aplicar la política de vinculación definida por identidad.

**Postcondición:** sesión válida o permanencia en estado no autenticado.

### CU-002 — Habilitar rol de conductor

- **Actor principal:** ACT-002.
- **Objetivo:** obtener autorización para publicar y administrar viajes.
- **Precondiciones:** sesión válida.
- **Disparador:** el usuario inicia la habilitación del rol.

**Flujo general**
1. La aplicación explica los requisitos y etapas.
2. El usuario completa los datos solicitados.
3. Adjunta la documentación requerida, si corresponde.
4. El sistema valida formato y completitud.
5. La solicitud queda registrada.
6. Se informa el estado y los pasos siguientes.
7. Cuando la habilitación se aprueba, se habilitan las capacidades correspondientes.

**Pendiente de definición:** documentos exactos, revisión automática/manual, estados, notificaciones, vencimientos y motivos de rechazo.

### CU-003 — Buscar un viaje

- **Actor principal:** ACT-003.
- **Objetivo:** encontrar viajes que coincidan con el trayecto y criterios del pasajero.
- **Precondiciones:** sesión válida.
- **Disparador:** el pasajero abre Viajes o inicia una búsqueda.

**Flujo principal**
1. La aplicación presenta el buscador.
2. El pasajero define origen y destino.
3. Agrega filtros opcionales.
4. El sistema consulta los viajes disponibles.
5. La aplicación presenta resultados ordenables y filtrables.
6. El pasajero abre un resultado para consultar su detalle.

**Alternativas**
- Sin resultados: explicar que no hay coincidencias y permitir modificar criterios.
- Sin permiso de ubicación: la búsqueda manual debe seguir disponible.
- Error de red: conservar criterios y permitir reintentar.

### CU-004 — Consultar detalle de viaje

- **Actor principal:** ACT-003.
- **Objetivo:** evaluar si un viaje es adecuado antes de solicitar una plaza.
- **Precondiciones:** sesión válida y viaje consultable.
- **Flujo**
1. El pasajero abre un viaje.
2. Consulta trayecto, fecha, horario, plazas, precio y condiciones disponibles.
3. Consulta información pública del conductor y señales de confianza disponibles.
4. Decide continuar o volver a resultados.

**Pendiente:** catálogo definitivo de campos visibles, políticas de privacidad y datos que se revelan antes de confirmar una reserva.

### CU-005 — Publicar un viaje

- **Actor principal:** ACT-004.
- **Objetivo:** ofrecer un trayecto con plazas disponibles.
- **Precondiciones:** sesión válida y rol conductor habilitado.
- **Flujo general**
1. El conductor inicia la publicación.
2. Completa origen, destino, fecha y horario.
3. Define plazas y condiciones del viaje.
4. Revisa la información y el precio.
5. Confirma la publicación.
6. El backend valida permisos, datos y disponibilidad.
7. El viaje queda publicado y visible según sus criterios.

**Alternativas**
- Rol no habilitado: dirigir al flujo de habilitación.
- Datos inválidos: señalar los campos a corregir.
- Error de persistencia: no confirmar una publicación que no se guardó.

### CU-006 — Solicitar una reserva

- **Actor principal:** ACT-003.
- **Actor secundario:** ACT-004.
- **Objetivo:** solicitar una o más plazas en un viaje.
- **Precondiciones:** sesión válida; viaje elegible; capacidad disponible según validación del servidor.
- **Flujo general**
1. El pasajero abre el detalle del viaje.
2. Selecciona la cantidad de plazas y completa los datos requeridos.
3. Revisa el resumen de la solicitud.
4. Confirma el envío.
5. El cliente ejecuta el caso de uso de solicitud.
6. El backend valida nuevamente disponibilidad y reglas.
7. Se registra la solicitud con su estado inicial.
8. Se informa el resultado y se actualiza la sección de reservas.

**Alternativas**
- Ya existe una solicitud incompatible: informar y evitar duplicación según política.
- No quedan plazas: rechazar la operación sin crear una reserva inválida.
- Viaje cancelado o cerrado: impedir la solicitud.
- Error de red: permitir reintentar de forma segura sin duplicar operaciones.

### CU-007 — Gestionar solicitudes como conductor

- **Actor principal:** ACT-004.
- **Objetivo:** revisar solicitudes y administrar los pasajeros de sus viajes.
- **Precondiciones:** rol conductor habilitado y existencia de solicitudes asociadas.
- **Flujo general**
1. El conductor abre Mis viajes o el detalle de una publicación.
2. Consulta solicitudes y sus datos permitidos.
3. Revisa cada solicitud.
4. Acepta o rechaza según las acciones habilitadas.
5. El backend valida nuevamente el estado y la capacidad.
6. El pasajero recibe el resultado mediante los canales disponibles.

**Pendiente:** definir vencimiento de solicitudes, orden de atención, aceptación parcial y concurrencia cuando dos solicitudes compiten por las últimas plazas.

### CU-008 — Consultar y gestionar reservas

- **Actor principal:** ACT-003 o ACT-004.
- **Objetivo:** consultar las reservas relacionadas con el usuario y realizar acciones permitidas.
- **Precondiciones:** sesión válida.
- **Flujo**
1. El usuario abre Mis reservas o Mis viajes según su rol.
2. Consulta viajes y reservas agrupados por estado o fecha.
3. Abre un elemento para ver el detalle.
4. Ejecuta una acción disponible.
5. El backend verifica que el usuario sea parte de la operación y que la transición esté permitida.
6. La aplicación refleja el nuevo estado.

**Pendiente:** catálogo de estados, cancelaciones, cambios, historial y reglas de reprogramación.

### CU-009 — Comunicarse con participantes

- **Actor principal:** ACT-003 o ACT-004.
- **Objetivo:** coordinar aspectos del viaje.
- **Precondiciones:** sesión válida y conversación accesible para el usuario.
- **Flujo**
1. El usuario abre Mensajes.
2. Selecciona una conversación.
3. Consulta mensajes previos.
4. Envía un mensaje o adjunto permitido.
5. El sistema distribuye el evento y actualiza la conversación.
6. La aplicación muestra el nuevo mensaje y su estado disponible.

**Excepciones:** desconexión, envío fallido, adjunto inválido, usuario bloqueado o conversación no autorizada.

### CU-010 — Compartir ubicación y seguir un viaje

- **Actor principal:** ACT-004.
- **Actores secundarios:** ACT-003 y ACT-009.
- **Objetivo:** facilitar el seguimiento durante el trayecto.
- **Precondiciones:** viaje en estado compatible y permisos de ubicación otorgados cuando sean necesarios.
- **Flujo general**
1. El conductor inicia el seguimiento.
2. La aplicación obtiene ubicación según permisos y capacidades del dispositivo.
3. Comparte actualizaciones con los participantes autorizados.
4. El pasajero consulta la ubicación y el estado del seguimiento.
5. Al finalizar o detener el seguimiento, cesa la publicación de nuevas posiciones.

**Pendiente:** estados del seguimiento, intervalos, precisión, retención, consumo de batería y comportamiento con permisos denegados.

### CU-011 — Generar y gestionar cobro del viaje

- **Actor principal:** ACT-004.
- **Actor secundario:** ACT-003.
- **Actor externo:** ACT-007.
- **Objetivo:** facilitar el cobro de los importes correspondientes a los pasajeros.
- **Precondiciones:** viaje y participantes elegibles para el flujo de cobro.
- **Flujo general**
1. El conductor abre el seguimiento o la sección de cobro.
2. Selecciona la modalidad habilitada.
3. Consulta el importe correspondiente a cada pasajero.
4. Confirma la generación del cobro.
5. El backend crea o solicita la operación al proveedor.
6. La aplicación presenta el medio de pago, por ejemplo QR, cuando corresponda.
7. El proveedor procesa el pago y comunica el resultado.
8. El backend verifica el evento y actualiza el estado.
9. La app muestra el estado actualizado por pasajero.

**Reglas críticas**
- No confundir el importe individual de cada pasajero con un total agregado.
- La confirmación visual de un pago debe depender de una confirmación verificable del backend/proveedor, no de la mera apertura del QR.
- Los webhooks deben procesarse de forma idempotente.

**Pendiente:** definir formalmente las modalidades de pago conjunto/individual, reintentos, expiración, devolución y conciliación.

### CU-012 — Recibir notificaciones

- **Actor principal:** ACT-002.
- **Actor secundario:** ACT-008.
- **Objetivo:** conocer eventos relevantes de la cuenta y sus operaciones.
- **Flujo**
1. El backend registra un evento notificable.
2. Determina destinatarios y preferencias.
3. Genera la notificación interna.
4. Intenta entregarla por los canales habilitados.
5. La app permite consultar la bandeja y el detalle.

**Pendiente:** matriz evento-destinatario-canal, preferencias, permisos, tokens, reintentos y deduplicación.

### CU-013 — Crear un reclamo

- **Actor principal:** ACT-003 o ACT-004.
- **Objetivo:** solicitar asistencia al equipo.
- **Precondiciones:** sesión válida.
- **Flujo**
1. El usuario entra a Ayuda y soporte.
2. Completa el motivo y la descripción solicitada.
3. Envía el reclamo.
4. El backend registra el ticket.
5. La aplicación informa que fue recibido.

### CU-014 — Administrar un reclamo

- **Actor principal:** ACT-005.
- **Objetivo:** dar seguimiento a un reclamo.
- **Precondiciones:** administrador autenticado y autorizado.
- **Flujo**
1. El administrador abre Reclamos en el panel.
2. Consulta el ticket y su contexto autorizado.
3. Actualiza estado o prioridad y agrega notas internas.
4. El panel guarda los cambios.
5. La información queda disponible para el equipo.

### CU-015 — Reportar un mensaje

- **Actor principal:** ACT-003 o ACT-004.
- **Objetivo:** informar contenido que requiere revisión.
- **Precondiciones:** mensaje visible para el usuario.
- **Flujo general**
1. El usuario selecciona la opción de reportar.
2. Indica el motivo solicitado.
3. Envía el reporte.
4. El backend registra el reporte.
5. El equipo autorizado lo consulta en el panel.

**Pendiente:** política de revisión, notificación al reportante, conservación de evidencia y medidas posteriores.

### CU-016 — Administrar perfil y preferencias

- **Actor principal:** ACT-002.
- **Objetivo:** mantener actualizada la información personal y preferencias.
- **Flujo general**
1. El usuario abre Mi perfil.
2. Consulta sus datos.
3. Modifica campos permitidos.
4. Confirma los cambios.
5. El backend valida y persiste.
6. La app refleja los datos actualizados.

**Pendiente:** campos editables, validaciones, privacidad, eliminación de cuenta y exportación de datos.

---

## 7. Reglas de negocio

Las reglas son invariantes del dominio. Deben aplicarse en el backend y reflejarse en el cliente para mejorar la experiencia; una validación exclusivamente visual no garantiza integridad.

### Identidad y roles

- **RN-001 [ACORDADO]** No existe acceso de exploración como invitado.
- **RN-002 [IMPLEMENTADO]** La identidad, sesión y roles pertenecen al módulo de identidad.
- **RN-003 [IMPLEMENTADO]** Las operaciones de conductor validan en el servidor el rol habilitado, la vigencia de la licencia y la integridad del perfil del vehículo; no confían en el estado de la interfaz.
- **RN-004 [PENDIENTE]** Definir si la habilitación de conductor puede suspenderse, vencer o revocarse y qué ocurre con viajes activos.

### Viajes

- **RN-010 [IMPLEMENTADO]** Un viaje publicado debe tener origen y destino válidos y distintos, con fecha y horario de salida futuros.
- **RN-011 [PROPUESTO]** La cantidad de plazas debe ser positiva y respetar la capacidad del vehículo.
- **RN-012 [IMPLEMENTADO]** No se admiten solicitudes, modificaciones ni aceptaciones para viajes cancelados, finalizados o que ya no acepten reservas.
- **RN-013 [PROPUESTO]** La edición de un viaje debe preservar la coherencia con las reservas existentes.
- **RN-014 [PENDIENTE]** Definir zona horaria, tolerancias horarias, publicación tardía y política de viajes pasados.

### Reservas

- **RN-020 [IMPLEMENTADO]** El dominio contempla validación y estados de reserva.
- **RN-021 [IMPLEMENTADO]** Las transiciones validan el estado actual y el actor autorizado para aceptar, rechazar, modificar, cancelar o definir el punto de encuentro de una reserva.
- **RN-022 [IMPLEMENTADO]** La asignación y el descuento de plazas se coordinan transaccionalmente y con actualización condicional para evitar sobreventa ante solicitudes concurrentes.
- **RN-023 [IMPLEMENTADO]** Un pasajero no puede mantener más de una solicitud pendiente o aceptada para el mismo viaje.
- **RN-024 [PENDIENTE]** Definir si una solicitud descuenta plazas al enviarse o solamente al aceptarse.
- **RN-025 [PENDIENTE]** Definir cancelación, penalidades, ausencias, reembolsos y cambios.

### Importes y pagos

- **RN-030 [ACORDADO]** El importe a abonar se debe expresar por pasajero.
- **RN-031 [IMPLEMENTADO]** El servidor obtiene el precio por asiento desde el viaje persistido y calcula el importe de cada confirmación; el cliente no es autoridad del precio final.
- **RN-032 [PROPUESTO]** Los estados de pago deben distinguir al menos operación iniciada, pendiente, aprobada, rechazada y cancelada cuando el proveedor los soporte.
- **RN-033 [IMPLEMENTADO]** Un webhook repetido no duplica la auditoría de pagos y una confirmación de cobro por asiento reutiliza el registro existente.
- **RN-034 [PENDIENTE]** Definir moneda, redondeos, comisiones, señas, saldos y política de reembolso.
- **RN-035 [PENDIENTE]** Definir cómo se representa un cobro combinado sin perder el detalle individual de cada pasajero.

### Mensajería, privacidad y confianza

- **RN-040 [IMPLEMENTADO]** Solo participantes autorizados pueden leer o enviar mensajes, adjuntos y ubicaciones en una conversación.
- **RN-041 [IMPLEMENTADO]** Un bloqueo impide las interacciones protegidas por la política de seguridad; las funciones de chats de amistad también requieren que la amistad permanezca activa.
- **RN-042 [IMPLEMENTADO]** El panel limita el contexto de reportes y oculta ubicaciones sensibles.
- **RN-043 [IMPLEMENTADO]** El panel no muestra números completos de medios de pago; utiliza marca y últimos cuatro dígitos.
- **RN-044 [PENDIENTE]** Definir retención y eliminación de mensajes, adjuntos y ubicaciones.

### Notificaciones

- **RN-050 [PROPUESTO]** La notificación informa un evento; no sustituye la consulta del estado real en el backend.
- **RN-051 [PROPUESTO]** La entrega push puede fallar sin revertir la operación de negocio que originó el aviso.
- **RN-052 [PENDIENTE]** Definir qué eventos se notifican, a quién, por qué canal y con qué prioridad.

### Reglas complementarias verificadas en la implementación

- **RN-060 [IMPLEMENTADO]** Una persona no puede reservar asientos ni solicitar un envío en su propio viaje.
- **RN-061 [IMPLEMENTADO]** Cada asiento reservado debe quedar asociado a una persona identificada; no se puede asignar la misma identidad a varios asientos. Los pasajeros sin cuenta deben proporcionar nombre, apellido, fecha de nacimiento, nacionalidad y género, y tener entre 18 y 99 años.
- **RN-062 [IMPLEMENTADO]** Una misma persona no puede mantener solicitudes activas en viajes cuyos intervalos horarios se superponen.
- **RN-063 [IMPLEMENTADO]** Mascotas y bebés solo se admiten cuando el conductor los acepta; la solicitud limita su cantidad a un acompañante por asiento y requiere los detalles y confirmaciones correspondientes.
- **RN-064 [IMPLEMENTADO]** El método de pago de cada pasajero debe pertenecer a los métodos aceptados por el conductor para ese viaje.
- **RN-065 [IMPLEMENTADO]** Los paquetes solo pueden solicitarse en viajes publicados, futuros y habilitados para envíos; el remitente no puede usar su propio viaje.
- **RN-066 [IMPLEMENTADO]** Solo el conductor del viaje puede gestionar los paquetes recibidos; la transición operativa exige una seña pagada y respeta la secuencia pendiente → aceptado → entregado.
- **RN-067 [IMPLEMENTADO]** El QR de cobro requiere un enlace HTTPS de un dominio permitido de Mercado Pago y la confirmación se limita a reservas aceptadas y asientos pertenecientes a esa reserva.
- **RN-068 [IMPLEMENTADO]** La ubicación en tiempo real solo puede iniciarse para participantes con reserva aceptada en un viaje activo, dentro de la ventana de dos horas previas y ocho horas posteriores a la salida; solo quien la inició puede actualizarla o detenerla.
- **RN-069 [IMPLEMENTADO]** Una persona no puede bloquear su propia cuenta.
- **RN-070 [IMPLEMENTADO]** Los reclamos enviados desde el canal móvil requieren una cuenta móvil existente y el correo informado debe coincidir con el de la cuenta autenticada.
- **RN-071 [IMPLEMENTADO]** El registro por correo requiere una dirección válida y única.
- **RN-072 [IMPLEMENTADO]** La verificación del registro usa un código temporal de diez minutos, limita los intentos fallidos y los reenvíos; la recuperación usa un enlace HTTPS configurado y un token de un solo uso con vencimiento.
- **RN-073 [IMPLEMENTADO]** Los métodos de pago y cobro deben declarar una finalidad válida; las tarjetas no se admiten como medio para recibir cobros.
- **RN-074 [IMPLEMENTADO]** Las solicitudes e invitaciones de amistad solo pueden responderse por la parte destinataria; las invitaciones propias no se pueden usar, son de un solo uso y vencen a los siete días.
- **RN-075 [IMPLEMENTADO]** Los webhooks de señas deben incluir una firma HMAC válida; solo se concilian pagos aprobados en ARS, vinculados a un paquete existente y con importe y método Mercado Pago coincidentes con la seña registrada.

---

## 8. Modelo conceptual del dominio

El siguiente catálogo es conceptual. No implica que los nombres coincidan con las tablas o clases actuales.

| Entidad | Responsabilidad | Relaciones principales |
|---|---|---|
| Usuario | Identidad de una persona | Roles, perfil, viajes, reservas, conversaciones |
| Perfil | Datos de presentación y contacto | Usuario |
| Rol / habilitación | Capacidades autorizadas | Usuario, documentación |
| Vehículo | Datos del vehículo ofrecido | Conductor |
| Viaje | Trayecto publicado | Conductor, reservas, paradas, evento |
| Parada | Punto intermedio del trayecto | Viaje |
| Reserva | Solicitud/participación de pasajero | Viaje, pasajero, pago |
| Pasajero de viaje | Participación individual | Viaje, usuario, cobro |
| Conversación | Canal de coordinación | Participantes, mensajes |
| Mensaje | Contenido enviado | Conversación, autor, adjuntos |
| Ubicación compartida | Posición temporal | Usuario, viaje |
| Pago | Operación económica | Pasajero, viaje, proveedor |
| Medio de pago | Instrumento/token de pago | Usuario, proveedor |
| Notificación | Aviso de un evento | Destinatario, referencia |
| Evento | Agrupación o contexto de viajes | Viajes, participantes |
| Paquete | Solicitud de envío | Remitente, destinatario, viaje |
| Calificación | Evaluación posterior | Autor, destinatario, viaje |
| Reclamo | Solicitud de soporte | Usuario, administrador |
| Reporte | Denuncia de contenido o conducta | Reportante, elemento reportado |
| Bloqueo / amistad | Relación social | Usuarios |

### 8.1 Relaciones y cardinalidades por confirmar

- Un usuario puede tener más de un rol.
- Un conductor puede publicar muchos viajes.
- Un viaje puede recibir múltiples solicitudes/reservas.
- Una reserva pertenece a un pasajero y a un viaje.
- Un viaje puede involucrar múltiples pasajeros.
- Una conversación puede tener dos o más participantes según el diseño implementado.
- Un pago puede corresponder a la obligación de un pasajero; la relación exacta entre pagos y reservas requiere inspección del esquema.
- Un evento puede asociar múltiples viajes.
- Un usuario puede generar múltiples reclamos y reportes.

### 8.2 Decisión de modelado importante

No utilizar una única cifra agregada para representar obligaciones individuales. La participación económica de cada pasajero debe conservar identidad, importe y estado propios. Cualquier resumen global es derivado y no reemplaza esos registros.

---

## 9. Estados y transiciones

Los estados exactos deben extraerse de enums, modelos, validadores y casos de uso reales. No se inventan nombres de estados como si fueran parte del contrato vigente.

### 9.1 Reserva

**[IMPLEMENTADO]** Existe una máquina de estados de reservas en el módulo móvil.

**[PENDIENTE]** Completar una tabla con:
- Estado inicial.
- Estados terminales.
- Transiciones permitidas.
- Actor autorizado para cada transición.
- Efectos secundarios (plazas, pago, notificación, chat).
- Operaciones idempotentes.
- Motivos de rechazo.

### 9.2 Viaje

**[PENDIENTE]** Documentar estados reales de publicación, confirmación, inicio, seguimiento, finalización y cancelación.

### 9.3 Habilitación de conductor

**[PENDIENTE]** Documentar estados de solicitud, revisión, aprobación, rechazo, vencimiento y revocación.

### 9.4 Pago

**[PENDIENTE]** Mapear estados internos con estados externos de Mercado Pago. No asumir equivalencia uno a uno sin revisar la integración.

### 9.5 Reclamo

El panel permite cambiar estado y prioridad. **[PENDIENTE]** enumerar valores válidos y transiciones.

---

## 10. Arquitectura actual

### 10.1 Estilo arquitectónico

**[IMPLEMENTADO] Monolito modular.**

La API de negocio se ejecuta en un único proceso FastAPI, con módulos internos que separan responsabilidades. Los módulos comparten proceso, configuración y persistencia; no son microservicios independientes.

La aplicación incluida en este paquete es un cliente móvil React Native + Expo. El backend conserva rutas administrativas para soporte, pero este ZIP no incluye un cliente web ni un panel React/Vite separado.

### 10.2 Componentes

| Componente | Tecnología / ubicación | Responsabilidad |
|---|---|---|
| App móvil | React Native, Expo, TypeScript | Experiencia de pasajero y conductor |
| Backend | FastAPI, Python | Reglas de negocio, API y autorización |
| Persistencia | SQLite local / PostgreSQL-Supabase | Datos del sistema |
| Soporte administrativo | Rutas del backend FastAPI | Operación y soporte mediante API autorizada |
| Entorno local | Scripts Bash + Python + Node.js | API, worker y Expo Development Client |
| Pagos externos | Mercado Pago | Checkout y notificaciones de pago |
| Identidad externa | Apple / Google | Autenticación federada |

### 10.3 Módulos backend identificados

- `backend/modulos/identidad/`: autenticación, sesión, perfil y conductor.
- `backend/modulos/viajes/`: viajes, reservas, paradas, seguimiento, eventos y cobro QR.
- `backend/modulos/mensajeria/`: conversaciones, mensajes, adjuntos y ubicación compartida.
- `backend/modulos/social/`: amistades, invitaciones y bloqueos.
- `backend/modulos/pagos/`: métodos, paquetes, checkout y webhooks.
- `backend/modulos/notificaciones/`: contratos de notificaciones.
- `backend/app.py`: raíz de composición FastAPI.
- `backend/db.py` y `backend/db_postgres.py`: persistencia SQLite/PostgreSQL.
- `backend/soporte.py` y componentes asociados: panel y operaciones internas.

### 10.4 Módulos móviles identificados

- `mobile/src/modules/viajes/`: catálogo, filtros y presentación.
- `mobile/src/modules/eventos/`: catálogo, detalle y creación de eventos.
- `mobile/src/modules/paquetes/`: solicitudes de envío y adaptación HTTP.
- `mobile/src/modules/reservas/`: contratos, validación, caso de uso y estados.
- `mobile/src/modules/identidad/`: usuario, sesión, credenciales y proveedores.
- `mobile/src/modules/mensajeria/`: conexión en tiempo real y eventos tipados.
- `mobile/src/modules/pagos/`: medios de pago/cobro y casos de uso.
- `mobile/src/modules/perfil/`: actualización de perfil.
- `mobile/src/di/container.ts`: composición e inyección de dependencias compartidas.

Los módulos comparten proceso y bundle. Las pantallas globales restantes se encuentran en migración progresiva.

### 10.5 Principios arquitectónicos

1. **Dominio independiente:** las reglas de negocio no deben depender de React Native, FastAPI, HTTP ni SDKs externos.
2. **Casos de uso explícitos:** las acciones del usuario se modelan como operaciones identificables.
3. **Puertos y adaptadores:** red, persistencia, mapas, identidad y pagos se aíslan detrás de contratos.
4. **Composición centralizada:** las dependencias se ensamblan en puntos de composición, no dentro de las pantallas.
5. **Módulos cohesivos:** cada módulo posee su lenguaje, reglas y contratos.
6. **Dependencias controladas:** evitar ciclos entre módulos; la comunicación debe ocurrir mediante contratos explícitos.
7. **Compatibilidad gradual:** las fachadas históricas se mantienen solo mientras existan consumidores que las necesiten.
8. **Una fuente de verdad:** las decisiones críticas de negocio se validan en backend.

### 10.6 Navegación móvil

**[ACORDADO]** La navegación principal conserva cuatro posiciones:
- Viajes.
- Mis reservas / Mis viajes.
- Mensajes.
- Mi perfil.

La publicación se inicia desde la acción principal del modo conductor y no agrega una quinta pestaña.

### 10.7 API

- Backend único en el puerto de desarrollo `8102`.
- API móvil bajo el prefijo `/mobile/*`.
- Webhook de Mercado Pago en `/webhooks/mercadopago`.
- Salud: `/health` y `/mobile/health`.
- Especificación OpenAPI: `/openapi.json`.

Los endpoints, esquemas, códigos de error y requisitos de autorización deben documentarse desde OpenAPI y los routers reales; esta especificación no reemplaza ese contrato.

---

## 11. Requisitos no funcionales

- **RNF-001 Seguridad:** autenticar y autorizar en backend todas las operaciones privadas.
- **RNF-002 Privacidad:** recolectar y exponer únicamente los datos necesarios para cada actor.
- **RNF-003 Integridad:** proteger plazas, reservas y pagos ante concurrencia y reintentos.
- **RNF-004 Disponibilidad:** manejar fallos de red y de proveedores sin estados falsamente exitosos.
- **RNF-005 Rendimiento:** listas, búsquedas y conversaciones deben responder fluidamente en dispositivos móviles.
- **RNF-006 Accesibilidad:** controles legibles, jerarquía clara, tamaños táctiles adecuados y soporte para movimiento reducido.
- **RNF-007 Mantenibilidad:** módulos cohesionados, contratos tipados y pruebas automatizadas.
- **RNF-008 Observabilidad:** errores y operaciones relevantes deben poder diagnosticarse sin registrar secretos ni datos sensibles.
- **RNF-009 Compatibilidad:** iOS como plataforma prioritaria y Android como plataforma soportada.
- **RNF-010 Consistencia:** la interfaz debe reflejar estados del backend y manejar carga, vacío, error y éxito.
- **RNF-011 Localización:** idioma español rioplatense y formatos locales de fecha, hora, moneda y localidades.
- **RNF-012 Resiliencia:** las notificaciones push y otros servicios secundarios no deben ser dependencias síncronas para confirmar operaciones centrales.

Los objetivos cuantitativos de rendimiento, disponibilidad, recuperación y retención están **pendientes de definir**.

---

## 12. UX/UI y comportamiento de interfaz

### 12.1 Principios visuales acordados

- Identidad cálida, profesional y cercana.
- Paleta crema/durazno/naranja, con el naranja como acento y sin saturación excesiva.
- Contraste suficiente y modo oscuro legible.
- Tipografía Inter con jerarquías consistentes.
- Componentes redondeados y sistema de espaciado centralizado.
- Animaciones puntuales, intencionales y accesibles.
- Evitar alertas nativas genéricas cuando sea viable un diálogo propio consistente.
- No mostrar controles que aparenten funcionar si la operación todavía no está disponible.

### 12.2 Estados que toda pantalla debe contemplar

1. Carga inicial.
2. Carga incremental cuando aplique.
3. Contenido disponible.
4. Estado vacío con explicación y acción siguiente.
5. Error recuperable con reintento.
6. Error no recuperable con orientación clara.
7. Estado sin conexión cuando corresponda.
8. Permiso denegado, cuando la pantalla dependa de una capacidad del dispositivo.
9. Operación en curso, evitando envíos duplicados.
10. Confirmación de éxito basada en respuesta real.

### 12.3 Criterios de navegación

- Mantener consistencia entre roles.
- Indicar claramente en qué sección está el usuario.
- Preservar contexto al volver de un detalle.
- Evitar que una pantalla dependa de un toque incidental para refrescar o mostrar información.
- Los botones deben expresar la acción y su consecuencia.
- Los filtros y ordenamientos deben comunicar qué criterio está activo.

---

## 13. Seguridad y privacidad

### 13.1 Principios

- Autorización por actor, propiedad y estado del recurso.
- Secretos y credenciales fuera del repositorio.
- Tokens protegidos y con expiración/revocación definidas.
- Datos de pago minimizados; no almacenar ni exponer datos completos de tarjetas.
- Ubicación visible únicamente a participantes autorizados y durante el período permitido.
- Auditoría sin cuerpos de solicitudes, contraseñas ni coordenadas sensibles.
- Protección contra abuso, enumeración de cuentas, spam y automatización maliciosa.
- Validación de archivos adjuntos y límites de tamaño/tipo.

### 13.2 Controles observados

- **[IMPLEMENTADO]** El panel utiliza autenticación administrativa, sesión firmada con expiración y limitación de intentos.
- **[IMPLEMENTADO]** La auditoría de escrituras no guarda cuerpos de solicitudes.
- **[IMPLEMENTADO]** Los reportes limitan el contexto visible y ocultan ubicaciones sensibles.
- **[IMPLEMENTADO]** Los metadatos de pago se muestran minimizados.

### 13.3 Pendientes de seguridad

- Política de retención y eliminación de datos.
- Exportación y eliminación de cuenta.
- Gestión de sesiones y dispositivos.
- Revisión de permisos por endpoint.
- Definir tolerancia temporal del timestamp y política anti-replay de los webhooks.
- Límites de frecuencia por operación.
- Política de tratamiento de incidentes y acceso interno.

---

## 14. Integraciones y dependencias externas

| Integración | Uso | Consideraciones |
|---|---|---|
| Apple Sign In | Autenticación | Configuración de audiencia y entorno |
| Google OAuth | Autenticación | Callback HTTPS público o development build según entorno |
| Mercado Pago | Checkout y cobros | Webhook, idempotencia y conciliación |
| Mapas / ubicación | Visualización y seguimiento | Permisos, precisión, batería y privacidad |
| Push | Avisos al dispositivo | Tokens, permisos, reintentos y soporte de plataforma |

**Nota Expo Go:** el README documenta limitaciones específicas de Expo Go para callback de Google OAuth, notificaciones remotas Android y ubicación en segundo plano. Estas limitaciones de desarrollo no deben confundirse con requisitos funcionales del producto final.

---

## 15. Panel administrativo

El panel web es una herramienta interna, no una aplicación pública para pasajeros o conductores.

Secciones documentadas:
- Resumen e indicadores.
- Usuarios.
- Viajes y reservas.
- Reclamos.
- Reportes.
- Actividad.
- Notificaciones.
- Paquetes y señas.
- Eventos y calificaciones.
- Licencias.
- Pagos.

El panel consulta el mismo backend y persistencia que la app. En la fase descrita, las acciones de escritura se concentran en estado, prioridad y notas internas de reclamos; el resto de las secciones es de consulta.

---

## 16. Estrategia de pruebas

### 16.1 Pirámide de pruebas

- **Unitarias de dominio:** reglas, validaciones, transiciones y cálculos.
- **Casos de uso:** coordinación de repositorios, servicios y políticas.
- **Integración:** persistencia, routers, autenticación y proveedores simulados.
- **Contrato:** esquemas API, eventos, respuestas y compatibilidad cliente/servidor.
- **Componentes UI:** estados, accesibilidad e interacciones.
- **E2E:** recorridos críticos de pasajero y conductor.
- **Regresión:** bugs corregidos y comportamientos ya estabilizados.

**Trazabilidad RN:** `test_reglas_negocio_documentadas.py` comprueba que los identificadores usados en backend y móvil existan en este catálogo, que cada comentario esté inmediatamente junto al código que documenta y que las validaciones móviles indiquen que el backend vuelve a validarlas. Las reglas de integridad del webhook de señas se verifican además con casos de pago aprobado, firma inválida, moneda, referencia, importe y método.

**Trazabilidad CU:** `test_casos_uso_documentados.py` exige una única anotación por caso de uso definido en la especificación y comprueba que el identificador esté inmediatamente encima de un método de aplicación.

### 16.2 Escenarios mínimos de aceptación

- Registro e inicio de sesión válidos e inválidos.
- Acceso no autorizado a recursos privados.
- Habilitación de conductor aprobada y rechazada.
- Publicación con datos válidos e inválidos.
- Búsqueda con resultados, sin resultados y error de red.
- Dos pasajeros compitiendo por las últimas plazas.
- Solicitud repetida por reintento de red.
- Aceptación/rechazo de reserva por actor no autorizado.
- Cancelación en estados permitidos y no permitidos.
- Mensaje enviado, duplicado, fallido y no autorizado.
- Ubicación con permisos concedidos y denegados.
- Pago aprobado, rechazado, pendiente y webhook repetido.
- Push sin permiso, token inválido y proveedor caído.
- Reclamo creado y actualizado por administrador.
- Reporte con acceso restringido al contexto sensible.

### 16.3 Mapeo de casos de uso a métodos principales

Cada identificador aparece una sola vez. El método indicado es el punto de entrada representativo de la capa de aplicación; las operaciones auxiliares que ejecuta no repiten el identificador.

| Caso de uso | Método principal anotado | Archivo |
|---|---|---|
| CU-001 | `GestorAutenticacionCorreo.iniciar_sesion` | `backend/modulos/identidad/casos_uso/autenticacion_correo.py` |
| CU-002 | `GestorLicenciaConducir.validar_y_guardar` | `backend/modulos/identidad/casos_uso/perfil.py` |
| CU-003 | `GestorBusquedaViajes.ejecutar` | `backend/modulos/viajes/casos_uso/busqueda_viajes.py` |
| CU-004 | `consultar_viaje` | `backend/modulos/viajes/consultas_viajes.py` |
| CU-005 | `GestorPublicacionViaje.ejecutar` | `backend/modulos/viajes/casos_uso/publicacion.py` |
| CU-006 | `GestorCreacionSolicitud.ejecutar` | `backend/modulos/viajes/casos_uso/solicitudes_creacion.py` |
| CU-007 | `GestorDecisionSolicitudes.ejecutar` | `backend/modulos/viajes/casos_uso/solicitudes.py` |
| CU-008 | `GestorConsultaSolicitudes.listar_propias` | `backend/modulos/viajes/casos_uso/solicitudes.py` |
| CU-009 | `GestorMensajes.enviar` | `backend/modulos/mensajeria/casos_uso/mensajes.py` |
| CU-010 | `GestorSeguimientoViaje.iniciar` | `backend/modulos/viajes/casos_uso/seguimiento.py` |
| CU-011 | `GestorCobrosViaje.generar_qr` | `backend/modulos/pagos/casos_uso/cobros_viaje.py` |
| CU-012 | `GestorBandejaNotificaciones.listar_notificaciones` | `backend/modulos/notificaciones/casos_uso/bandeja.py` |
| CU-013 | `GestorTickets.crear_autenticado` | `backend/modulos/soporte/casos_uso/tickets.py` |
| CU-014 | `GestorTickets.actualizar` | `backend/modulos/soporte/casos_uso/tickets.py` |
| CU-015 | `GestorAdjuntosChat.registrar_reporte` | `backend/modulos/mensajeria/casos_uso/adjuntos.py` |
| CU-016 | `GestorPerfilCuenta.actualizar` | `backend/modulos/identidad/casos_uso/perfil.py` |

### 16.4 Comandos de validación conocidos

```bash
cd mobile
npm run typecheck
npm run lint
npm test -- --runInBand
npx expo-doctor
cd ../backend
python -m pytest -q
```

El entorno local se prepara desde la raíz con `./preparar_entorno.sh` y se inicia con `./iniciar_todo.sh`. No se requiere Docker para el flujo de desarrollo incluido en este paquete.

---

## 17. Trazabilidad entre producto, dominio, código y pruebas

Cada requisito debe poder rastrearse de extremo a extremo:

| Requisito | Caso de uso | Regla | Módulo principal | Prueba |
|---|---|---|---|---|
| RF-001 Acceso | CU-001 | RN-001/002 | identidad | TST-001 |
| RF-011 Habilitar conductor | CU-002 | RN-003/004 | identidad | TST-002 |
| RF-020 Buscar viaje | CU-003 | RN-010/012 | viajes | TST-003 |
| RF-026 Publicar viaje | CU-005 | RN-010/011 | viajes | TST-004 |
| RF-030 Solicitar reserva | CU-006 | RN-020/024 | reservas/viajes | TST-005 |
| RF-040 Mensajería | CU-009 | RN-040/041 | mensajería | TST-006 |
| RF-042 Seguimiento | CU-010 | RN-044 | viajes/mensajería | TST-007 |
| RF-050 Cobros | CU-011 | RN-030/035 | pagos/viajes | TST-008 |
| RF-060 Notificaciones | CU-012 | RN-050/052 | notificaciones | TST-009 |
| RF-063 Soporte | CU-013/014 | — | soporte | TST-010 |

Los identificadores TST son referencias planificadas; deben reemplazarse por rutas y nombres de tests reales al completar la auditoría del código.

---

## 18. Decisiones de producto pendientes

Esta lista evita que decisiones importantes queden implícitas:

1. **Reservas:** estados exactos, vencimiento, aceptación parcial, cancelación y plazas retenidas.
2. **Conductor:** requisitos documentales, revisión, renovación y suspensión.
3. **Viajes:** campos obligatorios, edición, cancelación, paradas y recurrencia.
4. **Pagos:** pago individual/conjunto, señas, comisiones, reembolsos y conciliación.
5. **Seguimiento:** quién ve la ubicación, cuándo empieza y cuándo termina.
6. **Mensajería:** disponibilidad del chat antes/después del viaje y política de adjuntos.
7. **Notificaciones:** matriz de eventos, destinatarios y canales.
8. **Calificaciones:** quién califica a quién, ventanas de tiempo y moderación.
9. **Paquetes:** elegibilidad, responsabilidad, límites y relación con viajes.
10. **Eventos:** creación, moderación, asociación de viajes y ciclo de vida.
11. **Soporte:** SLA, escalamiento, cierre y reapertura de reclamos.
12. **Privacidad:** retención, eliminación, exportación y consentimiento.

---

## 19. Próximas tareas de documentación

Orden recomendado para convertir esta primera versión en una especificación plenamente contrastada:

1. Inspeccionar modelos y migraciones de base de datos y completar el diagrama entidad-relación.
2. Extraer enums y transiciones reales de viajes, reservas, pagos, conductor y reclamos.
3. Inventariar endpoints desde OpenAPI y asociarlos a casos de uso.
4. Revisar autorización por endpoint y completar la matriz de permisos.
5. Inspeccionar casos de uso y tests móviles/backend para enlazar cada requisito con evidencia.
6. Documentar errores API, idempotencia y eventos en tiempo real.
7. Completar diagramas de secuencia de reserva, aceptación, cancelación y cobro.
8. Convertir reglas pendientes de producto en decisiones explícitas.
9. Incorporar criterios de aceptación verificables a cada historia.
10. Revisar esta documentación en cada cambio funcional o arquitectónico.

---

## 20. Política de mantenimiento del documento

- Todo cambio de comportamiento debe actualizar requisitos, casos de uso y reglas afectados.
- Todo cambio de estado debe actualizar la máquina de estados y sus pruebas.
- Todo endpoint nuevo o modificado debe actualizar el contrato API.
- Todo módulo nuevo debe documentar responsabilidad, límites y dependencias.
- Toda integración externa debe documentar fallos, seguridad, reintentos e idempotencia.
- Los cambios de UX deben actualizar navegación, estados de pantalla y criterios de aceptación.
- No marcar una funcionalidad como implementada sin evidencia en código o pruebas.
- Registrar decisiones relevantes con fecha, contexto, alternativas y consecuencias.

### Registro de decisiones

| ID | Fecha | Decisión | Estado |
|---|---|---|---|
| ADR-001 | 2026-10-31 | Backend como monolito modular FastAPI | Implementado |
| ADR-002 | 2026-10-31 | Panel web separado y exclusivamente interno | Implementado |
| ADR-003 | 2026-10-31 | Navegación móvil principal de cuatro destinos | Acordado |
| ADR-004 | 2026-10-31 | Importes y obligaciones económicas individualizados por pasajero | Acordado |
| ADR-005 | 2026-10-31 | Documentación viva versionada junto al código | Propuesto en esta revisión |

---

## 21. Glosario

- **Viaje:** trayecto ofrecido por un conductor.
- **Conductor:** usuario habilitado para publicar y operar viajes.
- **Pasajero:** usuario que solicita participar de un viaje.
- **Solicitud de reserva:** intención enviada por un pasajero para obtener plazas.
- **Reserva:** registro que representa la solicitud y su evolución.
- **Plaza:** capacidad disponible para transportar a una persona.
- **Seguimiento:** función que permite compartir información de progreso/ubicación durante el viaje.
- **Cobro:** operación destinada a percibir el importe correspondiente.
- **Webhook:** notificación servidor a servidor enviada por un proveedor externo.
- **Monolito modular:** aplicación desplegada como una unidad, internamente separada en módulos con límites claros.
- **Caso de uso:** descripción de una interacción que produce un resultado de valor para un actor.
- **Regla de negocio:** condición que debe cumplirse independientemente de la interfaz utilizada.

---

**Fin de la especificación inicial.**  
Este documento es una base de trabajo y debe seguir completándose mediante inspección del código, contratos, migraciones y pruebas reales.
