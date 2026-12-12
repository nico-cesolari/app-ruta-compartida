<!-- Archivo: backend/modulos/soporte/README.md -->
# Módulo Soporte

Este documento describe los contratos y responsabilidades que están implementados en `backend/modulos/soporte/`. El panel administrativo es una interfaz interna del equipo: no reemplaza los flujos de la aplicación móvil ni constituye un backend separado.

## Responsabilidades

Soporte es propietario de:

- Tickets de reclamos y solicitudes de mejora creados desde móvil o portal.
- Consulta del historial público de cada ticket y administración de sus estados.
- Autenticación y autorización del panel administrativo.
- Revisión y moderación de reportes.
- Catálogos, consultas operativas y vistas de diagnóstico del panel.
- Auditoría operativa de las escrituras HTTP que se registran para el panel.

La API pública del módulo se compone en `api.py`. Expone el router y los puntos de integración del esquema, la auditoría y la limpieza de reportes asociados a una cuenta. Las rutas concretas se agrupan en `rutas/`; las reglas se implementan en `casos_uso/`; las consultas y escrituras de sus tablas viven en `persistencia/`.

## Contratos HTTP de tickets

| Método | Ruta | Acceso | Comportamiento |
| --- | --- | --- | --- |
| `POST` | `/mobile/soporte/tickets` | Sesión móvil Bearer | Crea un ticket para la cuenta autenticada |
| `GET` | `/mobile/soporte/mis-tickets` | Sesión móvil Bearer | Devuelve solo los tickets de esa cuenta y su historial público |
| `GET` | `/mobile/soporte/tickets/admin` | Token de administración | Lista tickets con filtros y paginación |
| `PATCH` | `/mobile/soporte/tickets/admin/{ticket_id}` | Token de administración | Actualiza estado, prioridad, respuesta o notas internas |

Para los endpoints administrativos, el adaptador lee el encabezado `X-Support-Admin-Token`. El listado admite `estado`, `q`, `limit` y `offset`. Los contratos se mantienen bajo el prefijo `/mobile` para no exigir cambios al cliente existente.

### Reglas de creación y privacidad

- Crear un reclamo requiere una sesión móvil vigente; no se puede crear un ticket para otra cuenta.
- El correo enviado debe coincidir con el correo de la cuenta autenticada. La comparación se realiza sobre el valor legible y normalizado.
- La consulta de “mis tickets” filtra por el ID de la cuenta autenticada; no acepta un ID de usuario enviado por el cliente.
- La respuesta móvil incluye el historial destinado al usuario, no las notas internas del equipo.
- La actualización del equipo se serializa por ticket mediante el bloqueo `ticket:{ticket_id}`. El estado se vuelve a leer después de adquirir el bloqueo.

## Ciclos de vida

Las políticas puras están en `politicas_tickets.py`. Los reclamos y las mejoras tienen estados y transiciones diferentes.

**Reclamos**

- Estados: `nuevo`, `en_revision`, `en_progreso`, `resuelto`, `no_resuelto` y `cerrado`.
- `nuevo` puede pasar a revisión, progreso, resuelto o no resuelto.
- `en_revision` puede pasar a progreso, resuelto o no resuelto.
- `en_progreso` puede volver a revisión, resolverse o marcarse no resuelto.
- `resuelto` y `no_resuelto` pueden reabrirse en revisión o cerrarse.
- Marcar un reclamo como `no_resuelto` exige un motivo.

**Solicitudes de mejora**

- Estados: `nuevo`, `en_revision`, `aprobada`, `rechazada`, `en_desarrollo`, `implementada` y `cerrado`.
- El flujo nuevo pasa a revisión; en revisión se aprueba o rechaza.
- Una mejora aprobada puede entrar en desarrollo o rechazarse; una mejora en desarrollo puede implementarse.
- Una mejora rechazada puede volver a revisión o cerrarse; una implementada puede cerrarse.
- Los registros heredados en `en_progreso` mantienen una transición de compatibilidad hacia implementación o rechazo.
- Rechazar una mejora exige un motivo.

El backend rechaza las transiciones que no figuran en las políticas. El texto de estado mostrado por el panel no debe utilizarse para inferir una transición permitida.

## Administración y permisos

La configuración productiva se carga desde `SUPPORT_ADMIN_ACCOUNTS_JSON`. Cada cuenta administrativa tiene un usuario individual, un hash de contraseña Argon2id, un secreto TOTP y uno de estos roles:

| Rol | Permiso |
| --- | --- |
| `lector` | Consulta; no puede ejecutar acciones reservadas al operador |
| `operador` | Moderación y operaciones administrativas no financieras |
| `finanzas` | Operaciones de operador y acciones financieras autorizadas |

Los casos de uso financieros llaman a la comprobación específica `exigir_rol_finanzas`; no alcanza con tener un token válido. Las operaciones de moderación que requieren intervención utilizan `exigir_rol_operador`.

Las sesiones administrativas se guardan en `sesiones_admin`, se validan contra la persistencia y se pueden revocar. Los códigos TOTP consumidos se registran para que el mismo código no permita crear varias sesiones. El acceso administrativo se limita por IP.

El modo de desarrollo puede admitir `SUPPORT_ADMIN_TOKEN` como compatibilidad local. En producción no debe habilitarse ese token compartido: se exigen cuentas individuales configuradas y MFA.

## Escrituras, historial y auditoría

La actualización de un ticket ejecuta, dentro de una misma operación de persistencia:

1. Adquirir el bloqueo del ticket y leer su estado vigente.
2. Validar el tipo de ticket y la transición solicitada.
3. Guardar los cambios.
4. Escribir un evento de historial cuando el cambio sea visible para el usuario.
5. Encolar la notificación pública si cambió el estado, la respuesta o el motivo público.
6. Registrar la auditoría administrativa de los cambios operativos.

Las tablas principales propiedad de Soporte incluyen `tickets_soporte`, `historial_tickets_soporte`, `actividad_sistema`, `revisiones_reportes`, `sesiones_admin` y `usos_totp_admin`. Las columnas e índices se preparan desde `persistencia/esquema.py`.

La auditoría HTTP registra metadatos de las operaciones configuradas (por ejemplo, método, ruta, actor, estado y fecha). No debe guardar cuerpos, contraseñas, tokens, secretos MFA ni texto de ubicación en vivo. Los paths deben mantenerse normalizados para no convertir identificadores personales en etiquetas de telemetría.

## Límites entre módulos

- Soporte consume Identidad para validar sesiones móviles y credenciales administrativas; no implementa su propia autenticación de usuario móvil.
- Soporte usa la API de Notificaciones para avisar al titular de un ticket; no escribe directamente en las tablas privadas de notificaciones.
- Los reintegros pertenecen a Pagos. Soporte verifica el rol financiero y registra la intervención administrativa, pero la ejecución financiera debe seguir el caso de uso y el ledger de Pagos.
- La eliminación de cuenta se coordina con el gestor propietario del ciclo de vida de cuenta; Soporte expone su limpieza de reportes como punto de integración.
- La web no debe conectarse directamente a SQLite/PostgreSQL ni duplicar reglas de estados o permisos.

## Pruebas recomendadas

Desde `backend/`:

```bash
python -m pytest \
  test_tickets_soporte_modular.py \
  test_actividad_soporte_modular.py \
  test_seguridad_soporte.py \
  test_moderacion_soporte_modular.py \
  test_soporte_panel_emails_cifrados.py -q
```

La suite completa y las comprobaciones de importación/dependencias se describen en el [README del backend](../../../backend/README.md). La [guía del panel administrativo](../../../docs/backend/panel-de-soporte.md) explica su configuración operativa; el [índice de documentación](../../../docs/README.md) agrupa las guías del proyecto; y la [arquitectura general](../../../ARCHITECTURE.md) documenta los límites del monolito modular.
