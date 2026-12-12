<!-- Archivo: docs/mobile/notificaciones-push.md -->
# Notificaciones push (iOS y Android)

Ruta Compartida ya registra el token Expo del dispositivo en el backend y envía los avisos de negocio mediante Expo Push Service. La bandeja interna sigue funcionando aunque el proveedor push no esté disponible.

## Preparación inicial (una sola vez)

Desde la carpeta `mobile/`:

1. Iniciá sesión en Expo:
   ```bash
   npx eas-cli@latest login
   ```
2. Vinculá esta app con un proyecto EAS:
   ```bash
   npx eas-cli@latest init
   ```
   EAS agrega `expo.extra.eas.projectId` a `app.json`. No inventes ese identificador: debe ser el proyecto real de tu cuenta.
3. Configurá credenciales nativas:
   ```bash
   npx eas-cli@latest credentials
   ```
   - Android: credencial de Firebase Cloud Messaging (FCM) HTTP v1.
   - iOS: clave de autenticación APNs de Apple.
4. Generá una instalación nativa de prueba:
   ```bash
   npx eas-cli@latest build --profile preview --platform all
   ```
   Para probar primero Android, usá `--platform android`; el perfil preview genera un APK instalable.

## Cómo probar

1. Instalá la build preview en un teléfono físico (no Expo Go).
2. Iniciá sesión con una cuenta de Ruta Compartida.
3. Abrí **Perfil → Configuración → Notificaciones → Activar notificaciones**.
4. Aceptá el permiso del sistema.
5. Desde otra cuenta, generá una solicitud de reserva o enviá un mensaje. El teléfono debe recibir el push.
6. Tocá la notificación: la app debe abrir la sección correspondiente (reservas o conversación).
7. En una notificación de reserva, la app resuelve el viaje asociado a la solicitud y abre la bandeja correcta filtrada por ese viaje, tanto para el pasajero como para el conductor.

## Consideraciones

- Expo Go no sirve para validar notificaciones push remotas en esta configuración de SDK. Se necesita una build nativa.
- Los permisos del sistema se solicitan desde Configuración; si ya fueron denegados, el botón abre los ajustes del dispositivo.
- El backend guarda el token por usuario y plataforma, actualiza tokens repetidos y elimina tokens que Expo informa como `DeviceNotRegistered`.
- El registro de token requiere que `eas init` haya agregado el `projectId` real en `mobile/app.json`.
- Las credenciales APNs y FCM pertenecen a tu cuenta/proyecto y deben configurarse en EAS; no se guardan claves privadas en Git.
- `EXPO_ACCESS_TOKEN` en el backend es opcional y solo se necesita si activás la seguridad de acceso al Expo Push Service.
- El contexto de una solicitud se consulta mediante `GET /solicitudes/{solicitud_id}/contexto`; el backend devuelve únicamente `viaje_id` y solo a una de las partes de esa reserva. Si la solicitud ya no existe o no pertenece a la cuenta, la app abre la bandeja general.
