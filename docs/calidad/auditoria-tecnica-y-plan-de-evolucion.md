<!-- Archivo: docs/calidad/auditoria-tecnica-y-plan-de-evolucion.md -->
# Auditoría técnica, reglas operativas y plan de evolución

> **Corte de auditoría:** 23/11/2026  
> **Repositorio:** `nico-cesolari/ruta-compartida`  
> **Rama auditada:** `main`  
> **Último commit de cambios:** `663d3fcf12e509dac41510ab5150e5ad112f4319`  
> **Objetivo:** contrastar la especificación funcional con el código real, documentar reglas observables y ordenar la siguiente etapa de arquitectura, calidad y UX.

> **Nota de vigencia:** este documento es una auditoría histórica de `main` (23/11/2026). Las referencias a `web/`, panel web, Docker y estados de CI describen ese corte y no significan que esos componentes estén incluidos en el paquete móvil/backend actual.

Este documento registra evidencia estática del repositorio. **No afirma que los tests se hayan ejecutado en esta auditoría ni que una función esté lista para producción por el solo hecho de existir código o una prueba.** Los comportamientos no demostrados quedan como pendientes.

## 1. Resumen ejecutivo

La base arquitectónica mejoró de forma material: el backend está organizado como monolito modular FastAPI, el cliente móvil ya tiene módulos verticales con casos de uso y repositorios, hay un composition root, pruebas unitarias/de integración y controles de arquitectura en CI.

Sin embargo, la presentación móvil todavía concentra demasiadas responsabilidades en cuatro pantallas:

| Pantalla | Líneas | Tamaño aproximado | Llamadas a hooks React detectadas | Diagnóstico |
|---|---:|---:|---:|---|
| `PantallaInicio.tsx` | 4.338 | 247 KB | 112 | Prioridad crítica: concentra búsqueda, ubicación, filtros, estados, reservas y UI. |
| `PantallaMensajes.tsx` | 2.246 | 123 KB | 84 | Prioridad alta: lista, conversación, realtime, offline, adjuntos, ubicación y bloqueo. |
| `PantallaReservas.tsx` | 1.742 | 98 KB | 45 | Prioridad alta: reservas, decisiones, cancelaciones, edición, paquetes y presentación. |
| `PantallaPublicarViaje.tsx` | 943 | 56 KB | 30 | Prioridad alta: formulario, validación, eventos, asientos, publicación y compartir. |

Los números se obtuvieron sobre los archivos de `main` y son indicadores de concentración, no métricas de rendimiento. La próxima etapa debe extraer responsabilidades de estas pantallas sin cambiar contratos ni flujos de forma accidental.

### Estado general de los ocho objetivos

| # | Objetivo | Estado basado en evidencia |
|---:|---|---|
| 1 | Validar requisitos contra el repositorio | **Auditoría inicial realizada.** Falta completar la trazabilidad de todos los requisitos y validar en ejecución. |
| 2 | Formalizar estados y reglas de reserva, viaje y pago | **Reglas actuales parcialmente reconstruidas.** Hay decisiones comerciales aún no implementadas/definidas. |
| 3 | Matriz de permisos por rol y recurso | **Matriz funcional inicial documentada.** Falta convertirla en matriz endpoint-por-endpoint y automatizar pruebas negativas. |
| 4 | Pruebas end-to-end de flujos críticos | **Pendiente.** Hay pruebas unitarias y de integración; no se encontró una suite E2E móvil dedicada. |
| 5 | Consolidar OpenAPI e integraciones | **OpenAPI generado por FastAPI y testeado parcialmente.** Falta contrato versionado, snapshots y guías completas. |
| 6 | Pruebas de tareas UX y métricas | **Pendiente.** No se encontró evidencia de pruebas moderadas ni métricas de comprensión. |
| 7 | Checklist de producción | **Checklist inicial documentado.** Falta evidencia operativa de backups, alertas, recuperación y simulacros. |
| 8 | Refactorizar pantallas grandes y recorridos | **Deuda confirmada por tamaño y responsabilidades.** Siguiente prioridad de implementación. |

## 2. Arquitectura real observada

### 2.1 Backend

**Confirmado:** el backend es una única aplicación FastAPI desplegada como un solo proceso. `backend/app.py` monta la API de negocio bajo `/mobile`, el webhook de Mercado Pago en `/webhooks/mercadopago`, y el router administrativo. No hay tres gateways independientes en los puertos 8101/8102/8103: esa descripción no corresponde al estado actual y debe considerarse obsoleta.

Evidencia:
- `backend/app.py`: Composition Root, API única, prefijo `/mobile`, webhook externo en raíz.
- `backend/modulos/enrutamiento.py`: composición/registro de rutas.
- `backend/modulos/viajes/composicion.py`: composición de subrouters de viajes.
- `backend/test_modular_app.py`: comprueba prefijos, rutas y ausencia de gateways separados.
- `README.md`: documenta el puerto 8102, health checks y OpenAPI.

Módulos backend observados:
- `identidad`: autenticación, OAuth, perfil, licencia y conductor.
- `viajes`: publicación, búsqueda, reservas, asientos, seguimiento, finalización/cancelación y QR.
- `mensajeria`: conversaciones, mensajes, adjuntos, bloqueo, reportes y WebSocket.
- `pagos`: métodos, checkout de seña de paquetes y webhook.
- `notificaciones`: bandeja y registro de tokens push.
- `social`: amistades, invitaciones y bloqueos.
- `soporte`: panel y operaciones administrativas.

### 2.2 Móvil

Tecnologías declaradas actualmente en `mobile/package.json`:
- Expo `^58.0.19`.
- React Native `0.88.0`.
- React `19.3.0`.
- TypeScript `~6.0.3`.
- Jest y `jest-expo` para pruebas.
- Script `architecture:check` para verificar límites modulares.

La aplicación comparte un único proyecto móvil. Los módulos verticales ya presentes incluyen viajes, reservas, identidad, mensajería, pagos, perfil, paquetes, localidades y eventos. La composición de dependencias está en `mobile/src/di/container.ts`.

**Importante:** versiones anteriores de la especificación que mencionen React Native 0.87 / React 19.2 / Expo SDK 57 están desactualizadas respecto del manifiesto de `main` auditado.

### 2.3 Presentación: deuda pendiente

La existencia de módulos de dominio no significa que las pantallas estén desacopladas. Los cuatro archivos medidos arriba mantienen orquestación y estado local de muchos subflujos. La refactorización debe llevar lógica de aplicación a casos de uso/hooks de módulo y dejar en la pantalla la composición de vistas y navegación.

## 3. Trazabilidad inicial de requisitos

Estados:
- **Evidencia de código:** existe implementación identificable; falta validar comportamiento completo en dispositivo/entorno.
- **Evidencia de test:** hay una prueba automatizada identificable.
- **Parcial:** existe una parte, pero no cubre el flujo completo.
- **Pendiente:** no se encontró evidencia suficiente o falta una decisión de negocio.

| Requisito | Evidencia del repositorio | Estado / brecha |
|---|---|---|
| Inicio de sesión y proveedores | `backend/modulos/identidad/router_oauth.py`; `mobile/src/modules/identidad/` | Evidencia de código. Validar callbacks, secretos y builds reales. |
| Habilitación conductor | `backend/modulos/viajes/router_publicacion.py` valida rol; licencia y perfil de vehículo; `backend/modulos/identidad/router_perfil.py` | Parcial. Falta documentar ciclo de revisión y estados administrativos completos. |
| Publicar viaje | `backend/modulos/viajes/router_publicacion.py`, POST `/viajes` | Evidencia de código; reglas de edición y operación requieren pruebas. |
| Buscar viajes | `backend/modulos/viajes/router_publicacion.py`, GET `/viajes`; módulo móvil viajes | Evidencia de código; falta prueba E2E de filtros y ordenamiento en UI. |
| Solicitar reserva | `router_solicitudes_creacion.py`; `SolicitarReserva.ts`; `SolicitarReservaUseCase.test.ts` | Código + prueba unitaria; falta E2E y pruebas de concurrencia de aceptación. |
| Aceptar/rechazar | `router_solicitudes_gestion.py`, decisión masiva | Evidencia de código; ampliar pruebas de permisos, simultaneidad y plazas. |
| Modificar solicitud | PUT `/solicitudes/{id}`; solo propietario y estado pendiente | Evidencia de código; falta E2E. |
| Cancelar reserva | POST `/solicitudes/{id}/cancelar`; solo propietario; pendiente/aceptada | Evidencia de código; falta política comercial de cancelación. |
| Cancelar/finalizar viaje | `router_estado_viaje.py` | Evidencia de código; no hay estado explícito de viaje iniciado. |
| Mensajería | `backend/modulos/mensajeria/router.py`; módulo móvil; tests de conversaciones/eventos | Parcial. Falta E2E de adjuntos, offline, bloqueo y ubicación. |
| Cobro QR de viaje | `router_cobro_qr.py` | Parcial: devuelve QR de link externo; importe es `null` y la API indica que no confirma automáticamente el pago. |
| Checkout de seña de paquete | `router_checkout_paquetes.py` | Evidencia de código; webhook valida firma y consulta el pago a Mercado Pago. Falta test de integración del proveedor/sandbox. |
| Notificaciones push | `backend/modulos/notificaciones/`; `test_notificaciones.py`; rutas de token | Código + tests unitarios; falta E2E en dispositivos y verificación de credenciales de producción. |
| OpenAPI | `backend/app.py`, `/openapi.json`; `test_modular_app.py` | Parcial. Se genera dinámicamente; falta snapshot/versionado y validación cliente-servidor. |
| Panel administrativo | `backend/modulos/soporte/`, `web/` | Evidencia de código; falta matriz de permisos y pruebas operativas completas. |

## 4. Reglas de negocio observables hoy

Esta sección describe lo que hace el código auditado. No sustituye la política comercial definitiva.

### 4.1 Reserva

Estados persistidos observados:
- `pendiente`: se crea al enviar una solicitud.
- `aceptada`: el conductor acepta.
- `rechazada`: el conductor rechaza.
- `cancelada`: el pasajero cancela o el viaje se cancela.

Transiciones observadas:
1. Crear solicitud: requiere usuario autenticado con rol pasajero, viaje existente, viaje `publicado` y fecha futura. No permite reservar el propio viaje.
2. El pasajero no puede mantener más de una solicitud `pendiente` o `aceptada` para el mismo viaje.
3. También se rechazan pasajeros duplicados con solicitudes activas en viajes que se superponen en horario.
4. La selección de plazas se valida contra el layout del vehículo, plazas ocupadas, bloqueadas y solicitudes pendientes. La creación usa una transacción `BEGIN IMMEDIATE`.
5. La solicitud nace como `pendiente`; crea/asegura una conversación pasajero-conductor y notifica al conductor.
6. Solo el conductor propietario del viaje puede listar todas sus solicitudes y decidirlas.
7. La decisión solo opera sobre solicitudes `pendiente`. Para aceptar, el viaje debe seguir `publicado`, no haber salido y tener plazas suficientes.
8. Al aceptar, se descuentan plazas. Si llega a cero, el viaje pasa a `completo`.
9. El pasajero propietario puede editar una solicitud solo mientras está `pendiente`.
10. El pasajero propietario puede cancelar cuando está `pendiente` o `aceptada`. Si estaba aceptada, se restituyen las plazas y un viaje `completo` vuelve a `publicado`.

**Pendiente de decisión formal:** expiración automática de solicitudes, ventana de cancelación, penalidades, no-show, reembolsos, reactivación, cancelación por conductor individual de reserva y política de disputa.

### 4.2 Viaje

Estados observados en rutas y escrituras:
- `publicado`: estado inicial de publicación y estado que admite nuevas reservas.
- `completo`: se alcanza cuando no quedan plazas libres; no equivale a que el viaje haya finalizado.
- `cancelado`: el conductor cancela; se cancelan solicitudes `pendiente` y `aceptada`, se finaliza seguimiento y se cierran sesiones de ubicación.
- `finalizado`: el conductor finaliza; una segunda petición devuelve éxito idempotente; un viaje cancelado no puede finalizarse.

Reglas observadas:
- Solo conductor con rol puede publicar.
- Fecha de salida debe ser futura.
- Origen y destino no pueden ser el mismo extremo.
- Al cancelar, se notifican pasajeros con solicitudes activas y se cancelan todos los paquetes asociados que no estén en un estado terminal (`cancelado`, `rechazado`, `completado` o `entregado`). Se preserva la trazabilidad de las señas pagadas y se informa al remitente que debe gestionar el reintegro con soporte.
- Las búsquedas públicas filtran viajes `publicado`.

**Brecha de modelo:** no se encontró una transición explícita `publicado/completo → en_curso` o `iniciado`. El seguimiento existe, pero el estado de negocio no representa claramente el inicio real. Debe definirse si se agrega `en_curso`, quién puede iniciarlo y cómo se resuelven llegadas/no-show.

### 4.3 Pagos y cobros

Hay dos capacidades diferentes y no deben confundirse:

**A. QR de cobro de un viaje**
- Endpoint POST `/viajes/{viaje_id}/qr-cobro`.
- Requiere conductor y viaje propio.
- Requiere enlace HTTPS de Mercado Pago guardado como método de cobro.
- Devuelve QR SVG y matriz con ese enlace.
- Devuelve `importe: null`.
- La respuesta declara que la app no confirma automáticamente el pago.

Por lo tanto, el QR actual **no es un pago integrado ni prueba de pago**. No debe mostrarse una reserva como pagada por escanear el QR ni por volver de la app externa.

**B. Seña de seguridad de paquetes**
- POST `/paquetes/{paquete_id}/checkout` crea preferencia de Mercado Pago.
- El webhook valida `x-signature` con HMAC, vuelve a consultar el pago en Mercado Pago y solo confirma cuando estado `approved`, moneda ARS, referencia, importe y método coinciden.
- GET `/paquetes/{paquete_id}/estado-sena` vuelve a consultar al proveedor para reconciliar.
- Si ya existe una preferencia activa, el backend la recupera en lugar de crear otro checkout; antes de reemplazar una preferencia vencida consulta pagos aprobados.
- La primera aprobación válida confirma la seña. Un segundo pago aprobado se conserva en `pagos_sena_excedentes` sin sobrescribir el pago principal.
- La cola unificada `pagos_sena_reintegros` registra los importes que requieren devolución tanto por cancelación de un paquete ya pagado como por un pago excedente. La migración incorpora los paquetes cancelados que ya tenían una seña pagada.
- La cola se alimenta al cancelar un viaje, cancelar un envío, rechazarlo cuando corresponda, eliminar una cuenta que deja envíos activos o detectar un pago aprobado adicional.
- Cada paquete conserva `moneda_sena_codigo` (ISO 4217), y el reintegro copia esa moneda junto con el importe en unidades menores. Cambiar el adaptador activo no reinterpreta importes históricos ni realiza conversión FX.
- Soporte puede consultar todos los casos mediante GET `/mobile/soporte/admin/pagos/reintegros-sena`, con autorización administrativa, filtros, paginación y contadores globales por estado.
- POST `/mobile/soporte/admin/pagos/reintegros-sena/{reintegro_id}/solicitar` inicia o reconcilia la devolución solo desde una sesión administrativa válida y aplica un límite de solicitudes.
- GET `/mobile/soporte/admin/pagos/reintegros-sena/{reintegro_id}/historial` devuelve una auditoría append-only con operador, acción, estado anterior/nuevo, estado del proveedor, referencia y fecha.
- La operación persiste una clave UUID `X-Idempotency-Key` y un lease exclusivo por reintegro. Los reintentos reutilizan la misma clave; antes de hacer POST se consulta el pago original y las devoluciones existentes para no duplicar una operación ambigua.
- Se verifica identificador del pago, estado, moneda ISO e importe en unidades menores. La solicitud omite `amount` para pedir una devolución total solo después de comprobar que el importe del ledger coincide exactamente con el pago original. La respuesta exige coincidencia de pago e importe y una referencia de reintegro para marcarlo completado.
- Estados operativos locales: `pendiente`, `solicitando`, `en_proceso`, `error_reintento`, `requiere_revision` y `reintegrado`. Solo una respuesta verificable `approved` cierra como `reintegrado`; las respuestas ambiguas quedan reintentables con la misma clave, y diferencias de datos o devoluciones parciales requieren revisión manual.
- Los errores 4xx permanentes no quedan en un bucle de reintentos. Los fallos de credenciales, rate limit, red y 5xx quedan recuperables después de corregir la causa. Los cuerpos de error del proveedor no se copian a los logs.
- El panel web tiene una sección Finanzas → Reintegros de señas con contadores globales, filtro de estado, confirmación antes de solicitar, consulta de estado e historial del operador.
- La operación no se ejecuta en segundo plano: soporte debe iniciarla explícitamente. No se efectuó una devolución real contra una cuenta de Mercado Pago en esta auditoría.
- Estados de la seña del paquete: `pendiente` y `pagada`; el estado de la devolución se conserva en su entidad independiente y no sustituye la trazabilidad del pago original.

**Pendiente crítico:** diseñar entidad de pago de viaje por reserva/pasajero, estados canónicos (por ejemplo `pendiente`, `iniciado`, `pendiente_confirmacion`, `aprobado`, `rechazado`, `cancelado`, `reembolsado`), idempotencia, conciliación, devoluciones, pagos parciales y comprobantes. Estos estados son propuesta, no implementación actual.

## 5. Matriz de permisos inicial

La autorización de servidor es la autoridad; ocultar botones no constituye seguridad.

| Recurso / acción | Visitante | Usuario autenticado | Pasajero | Conductor | Soporte/admin |
|---|---|---|---|---|---|
| Registro/login | Permitido | — | — | — | Acceso administrativo separado |
| Perfil propio | No | Sí | Sí | Sí | Según permiso interno |
| Licencia y perfil de conductor propios | No | Puede consultar/gestionar según endpoint | Según flujo | Sí | Revisión según rol interno |
| Publicar viaje | No | No por defecto | No salvo que tenga rol conductor habilitado | Sí | Consulta; no asumir edición |
| Buscar viajes | No hay modo invitado acordado | Sí | Sí | Sí | Consulta |
| Solicitar reserva | No | Requiere rol pasajero | Sí | Si además tiene rol pasajero | No como usuario final |
| Ver solicitudes de un viaje | No | No | No | Solo conductor propietario | Consulta limitada |
| Aceptar/rechazar solicitudes | No | No | No | Solo conductor propietario | No asumir permiso |
| Modificar/cancelar solicitud | No | No | Solo propietario y estados permitidos | No | No asumir permiso |
| Cancelar/finalizar viaje | No | No | No | Solo conductor propietario | No asumir permiso |
| Mensajes de conversación | No | Solo participante autorizado | Si participa | Si participa | Acceso de soporte acotado; validar |
| Adjuntos y ubicación | No | Participantes y vigencia | Según conversación | Según conversación | No asumir acceso irrestricto |
| QR de cobro | No | No | No | Conductor propietario + método de cobro válido | Consulta según permisos |
| Seña de paquete | No | Propietario del paquete | Según recurso | Según recurso | Operación según soporte |
| Push tokens y bandeja | No | Solo cuenta propia | Sí | Sí | No aplica |
| Reportes/reclamos | No | Usuario autenticado | Sí | Sí | Gestión administrativa |

**Regla de implementación:** para cada endpoint registrar (1) autenticación, (2) rol/capacidad, (3) propiedad del recurso, (4) estado que habilita la acción, (5) efecto sobre recursos relacionados. Añadir pruebas de acceso cruzado (usuario A intenta leer/modificar recurso de usuario B).

## 6. Pruebas y cobertura

### 6.1 Evidencia existente

- Backend: `backend/test_api.py`, `test_modular_app.py`, `test_notificaciones.py`, `test_chat_media.py`, `test_db_postgres.py`, `test_eliminar_cuenta.py`, `test_seed_demo.py`.
- Móvil: suite Jest en `mobile/__tests__/` con pruebas de casos de uso, mappers, repositorios, reducers, componentes y hooks.
- CI: `.github/workflows/validacion.yml` comprueba sintaxis, API, seeds, Expo Doctor, TypeScript, export iOS/Android, arquitectura, ESLint y Jest.
- CI backend: `.github/workflows/backend-modular-architecture.yml` ejecuta lint de imports y pruebas backend seleccionadas.

### 6.2 Estado de ejecución de CI en el corte

Las ejecuciones más recientes de ambos workflows terminan antes de iniciar sus jobs. GitHub informa `runner_id = 0` y `steps = []`; por lo tanto, esos estados no son evidencia de pruebas fallidas ni de pruebas aprobadas. La ejecución real de backend, móvil y web queda pendiente de recuperar runners y volver a correr los workflows.

### 6.3 Cobertura añadida del circuito financiero

Se añadieron pruebas de casos de uso para aprobación, devolución previa en proceso, discrepancia de importe, respuesta ambigua, estado ya reintegrado y referencia de devolución ausente. La persistencia se cubre con pruebas de leases concurrentes, conservación de clave idempotente, propietario del lease, sincronización del ledger de excedentes y fecha de resolución. También se comprueban autorización administrativa, limitación de solicitudes y contratos de rutas del panel.

Estas pruebas están versionadas, pero no se declara que hayan pasado en CI: las ejecuciones del corte no llegaron a iniciar un runner.

### 6.4 Lo que todavía no es E2E

No se encontró una suite dedicada de automatización de recorridos completos de UI móvil (por ejemplo Detox o Maestro) ni de panel web. Las pruebas de API con TestClient son integración de backend, no E2E de la aplicación instalada.

### 6.5 Suite E2E prioritaria propuesta

1. Registro/login → restauración de sesión → logout.
2. Habilitación de conductor → validación de licencia y perfil vehicular.
3. Conductor publica → pasajero busca → consulta detalle.
4. Pasajero solicita plaza → conductor acepta → pasajero ve reserva confirmada.
5. Rechazo y cancelación → plazas y estados consistentes.
6. Dos pasajeros compiten por últimas plazas → nunca sobreventa.
7. Conductor cancela viaje → solicitudes y sesiones de ubicación se cierran.
8. Mensajes de viaje → adjunto → reintento offline → bloqueo/reporte.
9. Inicio y fin de seguimiento → permisos de ubicación concedidos/denegados.
10. Cobro QR: mostrar claramente que es enlace externo y no confirmación de pago.
11. Seña de paquete: checkout sandbox → webhook firmado → consulta/reconciliación.
12. Push: token se registra, recibe evento, se da de baja y no afecta la transacción cuando falla.

Cada caso debe tener datos aislados, limpieza, pasos reproducibles, aserciones de estado en API y aserciones visibles en UI. Ejecutar en iOS y Android para los flujos críticos.

## 7. OpenAPI e integraciones

### 7.1 Estado actual

- FastAPI publica `/openapi.json`.
- API móvil bajo `/mobile/*`.
- Webhook de Mercado Pago en `/webhooks/mercadopago`.
- `backend/test_modular_app.py` comprueba rutas críticas y que no se publiquen prefijos de gateways obsoletos.

### 7.2 Trabajo pendiente

- Exportar OpenAPI como artefacto versionado por release.
- Generar diff de contrato en CI y bloquear cambios incompatibles no documentados.
- Documentar autenticación Bearer, errores comunes, paginación, límites, formatos de fecha y ejemplos.
- Definir política de versionado y compatibilidad móvil.
- Añadir pruebas de contrato para los DTO usados por TypeScript.
- Documentar OAuth Apple/Google por entorno, Mercado Pago sandbox/producción, push tokens y permisos de mapas/ubicación.

## 8. Plan de refactorización de recorridos

La prioridad es sacar responsabilidades de las pantallas, no fragmentarlas en cientos de componentes sin cohesión.

### Fase 1 — Inicio: límite de presentación

Objetivo: que `PantallaInicio.tsx` quede como coordinador de pantalla y navegación, no como dueño de todos los flujos.

Extracciones recomendadas:
- `modules/viajes/presentation/useBusquedaViajes.ts`: filtros, criterios, búsqueda, última búsqueda aplicada y estados de carga.
- `modules/localidades/presentation/`: selección, recientes y ubicación, reutilizando el módulo existente.
- `modules/reservas/presentation/useSolicitudReserva.ts`: apertura, selección, validación y envío; backend sigue siendo autoridad.
- Componentes de presentación separados para encabezado/búsqueda, mapa cercano, resultados, filtros y hoja de reserva.
- Mover helpers puros de fechas, identidad de pasajeros y normalización a utilidades del módulo correspondiente.
- La pantalla conserva composición, callbacks de navegación y layout de alto nivel.

Criterios de salida:
- Reducir drásticamente estado local y tamaño de pantalla.
- Ninguna llamada HTTP ni regla de negocio nueva dentro del componente.
- Pruebas unitarias de hooks/casos de uso y pruebas de render para estados loading/empty/error/success.
- Sin cambios en rutas, textos ni semántica de reserva salvo aprobación explícita.

### Fase 2 — Publicación: wizard por pasos

Separar:
- Modelo de borrador y validaciones de dominio.
- Selección de origen/destino y paradas.
- Fecha/hora y condiciones.
- Vehículo/layout/asientos.
- Precio y métodos aceptados.
- Revisión previa y confirmación de publicación.

La publicación debe permitir guardar/recuperar borrador si el producto lo aprueba. El backend valida nuevamente todo; las validaciones cliente mejoran feedback, no sustituyen autoridad.

### Fase 3 — Reservas: bandejas y detalle

Separar lista de reservas propias, solicitudes recibidas por conductor, detalle de reserva, acciones, historial y paquetes. Centralizar etiquetas/transiciones en un modelo tipado. Evitar que pagos de paquetes se mezclen visual y conceptualmente con reservas de asientos.

### Fase 4 — Mensajería: lista y conversación

Separar lista de conversaciones, detalle, composer, adjuntos, ubicación compartida, estado realtime/offline y bloqueo/reporte. La pantalla no debe administrar simultáneamente filesystem, permisos, WebSocket, colas y renderizado.

### Reglas de ejecución de la refactorización

- Hacer una fase por vez, en commits pequeños sobre `main` según el flujo acordado.
- Antes de mover código, agregar pruebas de caracterización de los comportamientos actuales.
- No introducir dependencias o patrones sin una necesidad concreta.
- Mantener el dominio libre de React Native y proveedores.
- Correr typecheck, lint, architecture check y tests antes de cerrar cada fase.
- Actualizar esta auditoría y la especificación cuando cambien límites, contratos o reglas.

## 9. Plan de validación UX

No se debe declarar que una pantalla es “más clara” solo por preferencia del equipo. Validar tareas con usuarios que representen pasajero y conductor.

### Tareas moderadas

- Encontrar un viaje para una ruta y fecha dadas.
- Explicar por qué un resultado aparece primero y cambiar el orden.
- Publicar un viaje con una parada, plazas y condiciones.
- Entender qué sucede después de solicitar una reserva.
- Aceptar o rechazar una solicitud como conductor.
- Cancelar una reserva y explicar el impacto en plazas.
- Encontrar una conversación asociada a un viaje y compartir ubicación.
- Identificar cuánto debe pagar cada pasajero y qué confirma (o no) el QR.

### Métricas mínimas

| Métrica | Cómo medir | Objetivo inicial propuesto |
|---|---|---|
| Éxito de tarea | Tareas completadas sin ayuda / tareas intentadas | ≥ 85% en flujos principales |
| Tiempo de tarea | Mediana desde inicio a resultado | Comparar línea base vs iteración; no fijar umbral sin baseline |
| Errores críticos | Acciones equivocadas con impacto en reserva/pago | 0 en prueba moderada |
| Comprensión de estados | Usuario explica qué significa pendiente/aceptada/cancelada | ≥ 90% de respuestas correctas |
| Comprensión de importes | Usuario identifica el importe individual que le corresponde | ≥ 90% |
| Recuperación | Usuario se recupera de error sin asistencia | ≥ 80% |
| Confianza percibida | Escala breve post-tarea | Medir tendencia por iteración |

Registrar perfil de participante, dispositivo, versión, tarea, resultado, errores, citas anonimizadas y severidad. No almacenar información personal innecesaria.

## 10. Checklist de preparación para producción

### Seguridad
- [ ] Secretos en gestor seguro; rotación y separación por entorno.
- [ ] JWT: expiración, revocación, rotación de secreto y protección ante abuso.
- [ ] Autorización server-side por rol, propiedad y estado en todos los recursos.
- [ ] Rate limiting en autenticación, creación de reservas, mensajes y webhooks.
- [ ] Validación de MIME, tamaño, contenido y acceso a adjuntos.
- [ ] Webhook: firma, tolerancia temporal, idempotencia y trazabilidad.
- [ ] CORS, TLS, cabeceras y configuración de producción revisadas.
- [ ] Logs sin contraseñas, tokens, datos de pago ni ubicación precisa innecesaria.
- [ ] Política de privacidad, retención, borrado y respuesta a incidentes aprobada.

### Datos y continuidad
- [ ] Backups automáticos cifrados.
- [ ] Retención de backups definida.
- [ ] Restauración probada en entorno aislado.
- [ ] Migraciones con plan de rollback/forward fix.
- [ ] Integridad y restricciones de base de datos verificadas.
- [ ] Objetivos RPO/RTO definidos y aceptados.

### Observabilidad y operación
- [ ] Health checks que comprueben dependencias críticas.
- [ ] Logs estructurados y correlación de solicitudes.
- [ ] Métricas de latencia, errores, reservas, pagos y push.
- [ ] Alertas con responsables y umbrales.
- [ ] Dashboard de estado de Mercado Pago, push y base de datos.
- [ ] Procedimiento de incidentes y comunicación a usuarios.
- [ ] Runbooks para fallos de login, reservas, pagos, notificaciones y chat.

### Release móvil
- [ ] Development/production builds separados; no validar push productivo solo con Expo Go.
- [ ] OAuth callbacks, bundle IDs, package IDs y claves revisadas.
- [ ] Permisos de ubicación, cámara, archivos y notificaciones justificados.
- [ ] Pruebas en dispositivos físicos iOS y Android.
- [ ] Accesibilidad, reduced motion, offline y mala conectividad revisados.
- [ ] Versionado, actualización obligatoria y rollback documentados.

### Soporte y negocio
- [ ] Matriz de permisos administrativos y auditoría.
- [ ] Proceso de reclamos, reportes, bloqueo y apelación.
- [ ] Políticas de cancelación, no-show, reembolsos y disputas.
- [ ] Mensajes de soporte y estados visibles para el usuario.
- [ ] Responsable operativo y horario de atención definidos.

## 11. Próxima secuencia de trabajo recomendada

1. Cerrar matriz de estados y permisos con pruebas de caracterización backend.
2. Corregir brechas de integridad detectadas en aceptación/cancelación concurrente y añadir pruebas de carreras.
3. Instrumentar suite E2E de API + móvil para publicación y reserva.
4. Refactorizar Inicio por subflujos, preservando contratos y comportamiento.
5. Refactorizar publicación, reservas y mensajería en fases independientes.
6. Exportar OpenAPI y añadir control de compatibilidad a CI.
7. Ejecutar pruebas de tareas UX y ajustar con métricas.
8. Completar checklist de producción y realizar simulacro de restauración/incident response.

## 12. Evidencia y límites de esta auditoría

Esta auditoría es una inspección estática de la rama `main` y de los archivos indicados. No incluye ejecución de Docker, compilación, Jest, pytest, pruebas en dispositivos ni validación de credenciales de servicios externos. Antes de marcar un requisito como **verificado**, debe adjuntarse el resultado de la prueba correspondiente y el commit exacto.

Fuentes principales:
- `README.md`
- `backend/app.py`
- `backend/modulos/enrutamiento.py`
- `backend/modulos/viajes/router_publicacion.py`
- `backend/modulos/viajes/router_solicitudes_creacion.py`
- `backend/modulos/viajes/router_solicitudes_gestion.py`
- `backend/modulos/viajes/router_estado_viaje.py`
- `backend/modulos/viajes/router_cobro_qr.py`
- `backend/modulos/pagos/router_checkout_paquetes.py`
- `backend/modulos/mensajeria/router.py`
- `backend/modulos/notificaciones/router.py`
- `mobile/package.json`
- `mobile/src/di/container.ts`
- `mobile/src/modules/`
- `mobile/src/presentation/screens/PantallaInicio.tsx`
- `mobile/src/presentation/screens/PantallaPublicarViaje.tsx`
- `mobile/src/presentation/screens/PantallaReservas.tsx`
- `mobile/src/presentation/screens/PantallaMensajes.tsx`
- `.github/workflows/validacion.yml`
- `.github/workflows/backend-modular-architecture.yml`


## 13. Corrección posterior: casos de uso faltantes del módulo Paquetes

**Fecha:** 31/10/2026  
**Commits:** `51bb772`, `f220375`, `a5047d9`, `4d1ba09`

Durante la corrección de un fallo de Metro se detectó que `mobile/src/modules/paquetes/index.ts` exportaba cuatro casos de uso desde `application/`, pero el directorio y los archivos no existían en `main`. El contenedor de dependencias y la suite `mobile/__tests__/PaquetesUseCases.test.ts` ya dependían de esas clases.

Se restauraron los cuatro archivos esperados:
- `application/SolicitarPaquete.ts`: `RequestPackageUseCase`, con validaciones de datos esenciales y normalización de campos de texto.
- `application/ObtenerMisPaquetes.ts`: `GetMyPackagesUseCase`.
- `application/CancelarPaquete.ts`: `CancelPackageUseCase`, con validación del identificador.
- `application/GestionarPaquetesRecibidos.ts`: `ManageReceivedPackagesUseCase` y tipo `EstadoPaqueteGestionable`.

Se mantuvieron los nombres públicos que ya consumían `index.ts`, `container.ts` y las pruebas existentes. No se modificaron endpoints ni contratos HTTP.

**Verificación realizada:** se confirmó mediante el árbol remoto de `main` que los cuatro archivos ahora existen en las rutas exactas que Metro intenta resolver y que coinciden con las exportaciones del índice.

**Pendiente de ejecución local/CI:** correr `npm test -- --runInBand PaquetesUseCases`, `npm run typecheck`, `npm run lint` y export de Metro iOS. La corrección de rutas está confirmada en GitHub; no se declara aún una compilación local exitosa.


## 14. Ajuste de alineación de filas en Mi perfil

**Fecha:** 31/10/2026  
**Commits:** `1f81fda`, `89bd48c`

Se corrigió la distribución horizontal de las opciones de `PantallaPerfil.tsx`. La causa era que `BotonAccion` centraba por defecto el grupo de contenido y su etiqueta; ese comportamiento era correcto para botones convencionales, pero no para filas de navegación.

Cambios:
- Se agregó la propiedad optativa `alinearContenidoIzquierda` a `BotonAccion`; es explícita y no cambia el comportamiento de los botones existentes.
- En las filas del perfil, el icono conserva su columna izquierda, el texto ocupa el espacio flexible y queda alineado a la izquierda, y la flecha se distribuye al extremo derecho.
- Se ajustaron altura táctil, tamaño de iconos, peso tipográfico, padding horizontal y separación de encabezados/grupos.
- Se mantuvo centrada únicamente la cabecera de identidad (avatar y datos), como bloque visual de presentación; las opciones y sus títulos quedan alineados como una lista.

No se modificaron acciones, navegación, permisos ni contratos de datos.

**Pendiente de validación visual:** reiniciar Expo y revisar en iOS/Android el perfil con ambos roles, solo pasajero y solo conductor. No se declara una prueba visual ni un build ejecutado en esta corrección.



## 15. Correcciones de integridad monetaria y checkout — 23/11/2026

Se incorporaron correcciones posteriores a la auditoría estática:

- `backend/compartido/dinero.py`: las conversiones inversas, formato y serialización para el proveedor delegan también en el adaptador seleccionado. Las funciones admiten un código explícito para importes históricos; ARS permanece como valor predeterminado.
- `backend/modulos/pagos/casos_uso/checkout_paquetes.py`: la creación de una preferencia de seña adquiere primero un lease exclusivo por paquete. La preferencia se guarda solo con el token propietario del lease. Si la operación termina con una respuesta de proveedor ambigua (503/timeout), el lease se conserva hasta vencer para evitar iniciar en paralelo otra preferencia que podría duplicar el checkout. Si el proveedor respondió y falla la persistencia, la ejecución libera únicamente su propio lease.
- `backend/modulos/pagos/casos_uso/checkout_paquetes.py`: la firma HMAC del webhook se valida en tiempo constante y se exige una marca temporal numérica. No se impone una antigüedad máxima fija a la firma: Mercado Pago reintenta notificaciones cada 15 minutos y continúa reintentándolas después de varios intentos. La repetición del efecto de pago queda controlada por la unicidad persistente del identificador de pago.
- Se añadieron pruebas de exclusión de leases, reemplazo de leases vencidos, guardado condicionado por token, respuesta ambigua del proveedor, conversión con un adaptador de precisión distinta y aceptación de reintentos legítimos de webhooks antiguos.

**Límite de verificación:** estos cambios y sus pruebas quedaron versionados en `main`, pero no se declara que la suite haya pasado. En la ejecución de GitHub Actions consultada el 23/11/2026, los jobs terminan en fallo sin publicar pasos ni logs de ejecución (`steps: null)); el job de backend fue relanzado y quedó en cola al momento de la última consulta. No hubo ejecución local de Docker, Pytest, TypeScript, Jest ni builds nativos en esta sesión.

## Segunda pasada: concurrencia, WebSocket GPS y cobertura de límites

La creación de envíos y las transiciones operativas de paquetes adquieren
el mismo bloqueo transaccional del viaje que usa su cancelación; las transiciones
bloquean después el paquete, siempre en ese orden. Se vuelve a leer el paquete
tras adquirir los bloqueos y se rechaza operar sobre un viaje cancelado. Así se
evita insertar un paquete o aceptarlo mientras otra operación cancela el viaje.

El inicio y la escritura de posiciones GPS también comparten el bloqueo del
viaje con las operaciones de cancelación/finalización. Además, la escritura de
coordenadas rechaza explícitamente viajes cancelados o finalizados, aunque
existiera un registro de seguimiento inconsistente.

El WebSocket de seguimiento revalida periódicamente el token, la vigencia de
la sesión y el acceso actual al viaje. Si se revoca la sesión o se cancela la
reserva del pasajero, cierra el canal. Las conexiones y los eventos GPS tienen
límites persistentes por usuario.

El middleware HTTP aplica ahora límites generales a las rutas móviles no
clasificadas. Los endpoints de autenticación mantienen sus límites dedicados;
las rutas de chat, reservas, paquetes y eventos conservan sus cuotas más
restrictivas.

## 16. Validación reforzada de reintegros — 23/11/2026

Se reforzó la conciliación antes de ejecutar una devolución de Mercado Pago:

- El pago consultado debe coincidir en identificador, `external_reference` (ID del paquete), moneda ISO, estado admitido e importe histórico. Una referencia externa distinta bloquea la operación y exige revisión.
- Antes de emitir una nueva solicitud se consulta `GET /v1/payments/{id}/refunds`. Se suman los importes aprobados y los que continúan en proceso, en unidades menores de la moneda histórica.
- Si varias devoluciones parciales aprobadas completan exactamente el importe esperado, se registra el reintegro como completado y se conservan todas sus referencias.
- Si hay una devolución pendiente, se mantiene `en_proceso` y no se solicita otra. Si la suma excede lo esperado, los estados no se reconocen o el importe aprobado es incompleto, el caso queda en `requiere_revision` sin emitir otra solicitud.
- Las respuestas de Mercado Pago en estado aprobado o en proceso deben incluir una referencia verificable. Las respuestas incompletas no cierran el caso.
- Se añadieron pruebas para pago asociado a otro paquete, varias devoluciones parciales, excedentes duplicados, importes en proceso, referencias cruzadas y respuestas sin identificador.

El envío de devolución utiliza `POST /v1/payments/{id}/refunds` con `X-Idempotency-Key` persistida. Al no enviar `amount`, se solicita la devolución total; antes se verifica que el pago original corresponda exactamente a la seña registrada. La integración no se ha migrado a Orders API en esta iteración.

**Límite de verificación:** las pruebas quedaron versionadas, pero no se declara su ejecución exitosa. Las últimas ejecuciones de GitHub Actions consultadas para este commit terminaron antes de iniciar los jobs (`runner_id = 0`, `steps = 0`). No hubo ejecución local de Pytest, Docker ni compilaciones en esta sesión.

## 17. Snapshot monetario de viajes, cobros y presentación móvil — 23/11/2026

Se extendió el contrato de moneda histórica más allá de las señas de paquetes:

- Cada viaje persiste `moneda_precio_codigo` junto con `precio_por_asiento_centavos`. La publicación fija la moneda del adapter activo al crear el viaje.
- Los viajes anteriores sin snapshot se migran como ARS, que era la moneda operativa histórica. No se usa el adapter activo nuevo para reinterpretar sus importes.
- La búsqueda y el detalle presentan precio, símbolo, código ISO y decimales desde el snapshot del viaje. Si el adapter histórico no está registrado, la API devuelve un conflicto explícito en lugar de presentar un importe con moneda incorrecta.
- Cada confirmación manual por asiento persiste `moneda_codigo` e importe en unidades menores. Copia el código del viaje y mantiene compatibilidad de lectura para filas antiguas, que se interpretan como ARS.
- El QR de cobro manual presenta la moneda histórica del viaje. Sigue siendo un enlace externo y no constituye confirmación automática de pago.
- El backend permite configurar `MONEDA_CODIGO_ACTIVA` para nuevas operaciones, siempre que el adapter esté registrado. El registro valida código ASCII de tres letras, precisión entera de cero a cuatro decimales y los tres métodos del contrato. El valor predeterminado permanece en ARS.
- El lifespan de FastAPI valida `MONEDA_CODIGO_ACTIVA` antes de inicializar servicios y aceptar tráfico. Si el adapter no existe, el proceso falla al arrancar con un mensaje que identifica la variable y el código ausente.
- El móvil expone `registrarAdaptadorMoneda`: cada adapter declara código ISO, precisión y formato. Los DTO/mappers de viaje, QR, confirmación, paquete, checkout y consulta de seña conservan código, símbolo y decimales.
- El mensaje de cobro compartido usa el código y la precisión entregados por el QR; no usa `Intl.NumberFormat` fijo en ARS. La configuración de paquetes también entrega precisión para presentar la seña.
- Se propagó el snapshot de moneda a la pantalla de detalle del viaje, el resumen de reserva, el comprobante compartible del viaje publicado y el detalle de reserva. `PaymentRow` acepta código ISO y precisión para no volver a presentar importes históricos con ARS por defecto.
- Si una versión móvil todavía no registra una moneda, `formatearPrecio` muestra el número seguido del código ISO, usando la precisión de la API. No inventa un símbolo ni rompe la pantalla.
- Se añadieron pruebas para publicación, búsqueda, checkout/conciliación de señas, cobro por asiento, QR, repetición idempotente, mappers de viaje/paquete, configuración, adapters válidos e inválidos y fallback ISO.

**Límite de verificación:** estas pruebas están versionadas pero no se declara que hayan pasado. Las ejecuciones consultadas para el commit (`45244013172` y `45244013158`) terminaron antes de iniciar los jobs (`runner_id = 0`, `steps = 0`). No hubo ejecución local de Pytest, Jest, TypeScript ni builds nativos.

## 18. Unicidad global de pagos de seña y cuarentena de colisiones — 23/11/2026

Se agregó `pagos_sena_movimientos` como registro central de identidad de pagos de Mercado Pago:

- `pago_id` es clave primaria global, no una unicidad separada por tabla. Cada ID se clasifica una sola vez como `principal` o `excedente`, con paquete, importe en unidades menores, moneda ISO y fecha de registro.
- La confirmación principal y el registro de excedentes reclaman ese ID dentro de la misma transacción que sus respectivos ledgers. La clave primaria serializa eventos concurrentes incluso cuando los webhooks operan sobre paquetes distintos.
- La cola de reintegros continúa apuntando al pago original; no registra el mismo `pago_id` como otra transacción. Así un pago principal puede tener una devolución sin parecer un segundo cobro.
- Antes de encolar o aceptar una repetición del reintegro, se exige un movimiento global coincidente por ID, clasificación, paquete, importe, moneda y motivo. Una devolución no puede apropiarse de un ID huérfano ni reclasificar un pago principal como excedente.
- Si la escritura del ledger o el encolado del reintegro de un excedente falla, se eliminan también el movimiento y el excedente recién reservados. Una confirmación tardía de paquete cancelado revierte la operación completa si no puede dejar el reintegro en cola.
- El backfill copia pagos principales y excedentes históricos. Si encuentra un ID presente en ambos ledgers, asociado a otro paquete/motivo o con datos financieros malformados, conserva las filas originales, marca el movimiento como conflictivo y pone la devolución afectada en `requiere_revision`, con evento de historial. No intenta escoger o devolver automáticamente un pago ambiguo.
- Las filas históricas sin moneda continúan en ARS; el movimiento global conserva el código histórico del paquete/excedente. Los nuevos importes requieren valor positivo y un adapter registrado.
- Se agregaron regresiones para ambas direcciones de reclasificación, cambios de importe bajo el mismo ID, rollback ante conflicto con una devolución existente, backfill normal e idempotencia/cuarentena de colisiones históricas.

**Límite de verificación:** las pruebas están versionadas, pero no se afirma que hayan pasado. Las ejecuciones más recientes consultadas para este cierre (`45246838704` y `45246838542`) fallaron antes de asignar runner o ejecutar pasos (`runner_id = 0`, `steps = 0`). No hubo ejecución local de Pytest, Docker ni validación PostgreSQL en esta sesión.


## 19. Moneda histórica en comprobantes PDF (23/11/2026)

Se corrigió `mobile/src/modules/reservas/presentation/hooks/useCompartirComprobanteReserva.ts`: el importe del comprobante ya no fuerza `ARS` para todas las reservas. Ahora utiliza el código ISO persistido en el viaje (`moneda_codigo`) y delega el formato al registro de adaptadores monetarios del cliente.

Compatibilidad y seguridad:
- Los viajes históricos sin código ISO continúan usando `ARS`, coherente con la moneda operativa anterior.
- Si el viaje declara una moneda para la que el cliente no tiene adaptador, la generación falla de forma explícita y el flujo muestra el error; no se imprime un símbolo o importe engañoso.
- El comprobante mantiene el importe por asiento ya existente; esta modificación no altera el cálculo de cobros ni el ledger.

**Estado actualizado en la sección 21:** el formulario ya consume la configuración pública del backend, valida la compatibilidad con el adapter móvil y aplica la precisión e incremento correspondiente. Sigue pendiente verificar el comportamiento en dispositivo y con una moneda adicional real.


## 20. Contrato público de configuración monetaria (23/11/2026)

Se agregó `GET /mobile/configuracion/moneda` en `backend/app.py`. Devuelve exclusivamente los metadatos del adapter activo para nuevas operaciones: código ISO, nombre, símbolo y cantidad de decimales. No requiere autenticación porque no expone datos de usuario, importes, saldos ni secretos. La selección se obtiene del mismo registro de adapters del backend y no de una variable duplicada en el cliente.

Se amplió `backend/test_modular_app.py` para comprobar que la ruta forma parte de la API móvil y que el contrato contiene únicamente esos cuatro campos. La prueba está agregada, pero su ejecución queda pendiente de un runner CI operativo.

**Integración móvil completada en la sección 21:** el endpoint se consume desde el cliente HTTP público, el resultado se valida contra el adapter móvil y se propaga al formulario de publicación. La activación de una moneda nueva sigue requiriendo adapters backend y móvil compatibles.


## 21. Configuración monetaria desde backend en el formulario de publicación — 23/11/2026

Se integró la configuración monetaria pública en el cliente móvil sin duplicar una variable de entorno ni requerir autenticación para una lectura que no contiene datos privados:

- `mobile/src/data/datasources/ConfiguracionMonedaApi.ts` consume `/configuracion/moneda` a través de `HttpClient`; la URL base móvil ya aporta el prefijo `/mobile`.
- `mobile/src/di/container.ts` registra el cliente con el transporte HTTP público. `useServiciosPublicarViaje` lo expone a la pantalla.
- `useConfiguracionMonedaPublicacion` valida el código ISO, nombre, símbolo y precisión recibidos. También exige un adapter móvil del mismo código, con precisión y símbolo compatibles. Si la red falla, el contrato es inválido o falta el adapter, el paso de precio queda bloqueado y permite reintentar; no se inventa una moneda de reemplazo.
- `AdaptadorMoneda` admite metadatos opcionales de nombre, símbolo e `incrementoSugerido`. ARS declara su paso de $500. Una moneda nueva debe incorporar explícitamente su adapter móvil; registrar solo el código en backend no activa de forma automática el formulario.
- `backend/modulos/viajes/modelos.py` amplió el máximo estructural de precisión a cuatro decimales y valida en cada publicación contra `obtener_adaptador().decimales`. La aceptación del importe no depende de una precisión fija de dos decimales en el esquema.
- El campo de precio presenta el código ISO de la configuración activa, usa teclado decimal cuando la precisión lo admite y normaliza coma/punto. La validación impide ingresar más decimales que los declarados por el backend.
- Las referencias de ruta comparan únicamente viajes de la misma moneda (los datos históricos sin ISO se interpretan como ARS) y redondean la mediana usando el incremento del adapter. El cache de referencia incluye moneda e incremento para no reutilizar una mediana de otra configuración.
- Se amplió la suite móvil con pruebas del cliente de configuración, precisión decimal, redondeo por incremento y metadatos/validación de adapters.

**Límite de verificación:** las pruebas se agregaron y versionaron, pero no se afirma que hayan pasado. La compilación TypeScript, ESLint, Jest y la validación visual en iOS/Android quedan pendientes de una ejecución de CI con runners disponibles y de comprobación en dispositivo. La integración mantiene ARS como única moneda habilitada en este estado del backend; no se habilitó USD ni se agregó conversión cambiaria.



## 22. Moneda histórica en cobros QR y flujo de reserva móvil — 23/11/2026

La pasada adicional sobre la UI financiera encontró algunos componentes que todavía usaban el formato predeterminado ARS aunque los DTO ya contenían el snapshot monetario. Se propagó el código ISO y la precisión hasta esos puntos:

- `CobroSheet` elimina el formateador local con `currency: 'ARS'` y presenta el importe de referencia con `moneda_codigo` y `moneda_decimales` del QR.
- `TripCard` conserva la precisión histórica al presentar el precio, incluida la etiqueta accesible y la acción de reservar.
- El selector de asientos y su resumen reciben código ISO y precisión desde `Ride`; el precio unitario, el total estimado y la cifra por plaza ya no vuelven al formato ARS por omisión.
- El paso de acciones de la solicitud de reserva y el resumen final usan los metadatos del viaje para mostrar el importe unitario y el total.
- `PantallaReservaConfirmada` propaga la moneda del viaje a `PaymentRow`, de modo que la pantalla final de confirmación mantiene el mismo snapshot que el resto del flujo.
- Se añadieron regresiones para el fallback numérico + código ISO con distinta precisión y para el precio mostrado en el selector de asientos con una moneda sin adapter local.
- Se reparó también el ejemplo móvil de USD en `docs/moneda-adapters.md`; el fragmento queda como guía de implementación y no activa USD en el backend.

El helper de presentación mantiene dos comportamientos diferentes según el contexto: para UI general, una moneda histórica aún no registrada se muestra como número + código ISO con la precisión recibida; para el comprobante PDF, que usa el adapter estricto, una moneda sin adapter genera un error explícito en vez de producir un comprobante potencialmente engañoso.

**Estado monetario:** ARS continúa siendo la única moneda activa en backend y la única con adapter móvil registrado por defecto. Se conservan snapshots históricos y no se implementó conversión cambiaria.

**Límite de verificación:** las pruebas de formato, selector y configuración están versionadas, pero no se declara que hayan pasado. Las ejecuciones consultadas de GitHub Actions terminaron antes de asignar runner (`runner_id = 0`, `steps = 0`); tampoco se ejecutaron builds locales o pruebas en dispositivos en esta sesión.


## 23. Consistencia entre la moneda vista y la moneda persistida — 23/11/2026

La integración del formulario ya validaba la configuración al entrar al paso de precio, pero la revisión del flujo detectó una ventana de concurrencia: el backend podría cambiar la moneda activa entre esa consulta y el envío del viaje. En ese caso, el conductor podría publicar un importe que interpretó en una moneda distinta de la que finalmente se persistía.

Se cerró esa ventana en el contrato de publicación:
- El cliente envía `moneda_codigo` junto con el precio, como snapshot de la moneda que mostró el formulario.
- El backend compara ese código con el adapter activo al construir la operación. Si cambió, no crea el viaje y responde HTTP 409 para que el usuario revise el importe.
- El campo es opcional para mantener compatibilidad con versiones móviles anteriores; esas versiones continúan usando la moneda activa del servidor.
- Se mantiene la fuente de verdad del backend: el código recibido nunca selecciona una moneda ni permite publicar con una moneda no activa; solo detecta una configuración obsoleta.
- Se agregaron regresiones para moneda coincidente, moneda obsoleta y propagación del código ISO desde el formulario.

**Límite de verificación:** las regresiones quedaron versionadas. No se afirma que hayan pasado; la validación automatizada depende de que GitHub Actions asigne runners y ejecute los jobs. El control evita el desajuste entre cliente y servidor, pero no realiza conversión cambiaria ni modifica importes históricos.
