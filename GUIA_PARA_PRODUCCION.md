# Guía para producción — Ruta Compartida

> **Estado:** la app todavía **no está certificada para producción**. Completar las claves no alcanza: antes hay que cerrar la sección 8.
> Nunca subas claves reales a Git. Cargalas en el gestor de secretos del servidor y en las variables de EAS.

## 1. Cuentas necesarias

| Servicio | Para qué |
| --- | --- |
| Servidor (VM) + dominio | API, worker y HTTPS |
| Supabase | PostgreSQL y almacenamiento privado |
| Mercado Pago Developers | Señas, QR y reintegros |
| Expo / EAS | Compilación y push |
| Firebase | Push en Android (FCM) |
| Apple Developer | iOS, Sign in with Apple, push (APNs) |
| Google Play Console | Publicación Android |
| Google Cloud | Login con Google, Maps, Routes |
| Proveedor SMTP | Códigos de registro y recuperación |
| OpenAI (opcional) | Análisis de licencias |

## 2. Variables del backend

### 2.1 Obligatorias

| Variable | Valor |
| --- | --- |
| `APP_ENV` | `production` |
| `RUTA_COMPARTIDA_MODO_PILOTO` | `false`. **Si queda vacía en producción, se bloquean viajes, reservas, mensajes y pagos.** |
| `RUTA_COMPARTIDA_PUSH_HABILITADO` | `true` |
| `DATABASE_URL` | PostgreSQL con TLS (`?sslmode=require` o `verify-full`) |
| `ALLOWED_HOSTS` | Ej.: `api.tudominio.com` (sin `https://`) |
| `TRUSTED_PROXY_IPS` | CIDR del proxy. Con Caddy en la misma VM: `127.0.0.1/32` |
| `CORS_ALLOWED_ORIGINS` | Origen del panel web, si lo usás. Nunca `*` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Del proyecto Supabase. Sin esto no se guardan archivos |
| `GOOGLE_CLIENT_ID` (y `GOOGLE_CLIENT_ID_IOS`, `GOOGLE_CLIENT_IDS`) | Clientes OAuth de Google |
| `APPLE_CLIENT_ID` | `com.nicocesolari.rutacompartida` |
| `SUPPORT_ADMIN_ACCOUNTS_JSON` | Ver 2.3. Sin esto las migraciones fallan |

Buckets privados en Supabase: `chat-media`, `user-media`, `identity-documents`
(`SUPABASE_CHAT_MEDIA_BUCKET`, `SUPABASE_USER_MEDIA_BUCKET`, `SUPABASE_IDENTITY_DOCUMENTS_BUCKET`).

### 2.2 Claves secretas (11, todas distintas, mínimo 32 caracteres)

`JWT_SECRET`, `ACCESS_TOKEN_SIGNING_KEY_K1`, `ADMIN_JWT_SIGNING_KEY_K1`, `EMAIL_ENCRYPTION_KEY_K1`,
`EMAIL_LOOKUP_KEY_K1`, `EMAIL_VERIFICATION_KEY_K1`, `REFRESH_TOKEN_HASH_KEY_K1`,
`AUTH_RATE_LIMIT_KEY_K1`, `PRIVATE_MEDIA_SIGNING_KEY_K1`, `SECURITY_EVENT_HASH_KEY_K1`,
`IDENTIDAD_RESERVA_KEY_K1`

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(48))"   # una vez por cada clave
```

Guardá copia segura: **si perdés las claves de correo, los correos cifrados no se recuperan.**

### 2.3 Panel de soporte

```bash
cd backend && python generar_credenciales_admin.py TU_USUARIO
```

Poné el resultado dentro de un arreglo JSON en `SUPPORT_ADMIN_ACCOUNTS_JSON`. Roles: `lector`, `operador`, `finanzas`.
No uses `SUPPORT_ADMIN_TOKEN` en producción.

### 2.4 Mercado Pago (cobros y pagos)

| Variable | Valor |
| --- | --- |
| `MERCADOPAGO_ACCESS_TOKEN` | Token productivo |
| `MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET` | De tu aplicación MP |
| `MERCADOPAGO_OAUTH_REDIRECT_URI` | `https://api.tudominio.com/mobile/pagos/mercadopago/oauth/callback` |
| `MERCADOPAGO_TOKEN_ENCRYPTION_KEY` | Clave aleatoria propia (32+) |
| `MERCADOPAGO_WEBHOOK_URL` | `https://api.tudominio.com/webhooks/mercadopago` (señas de paquetes) |
| `MERCADOPAGO_WEBHOOK_SECRET` | Firma de Webhooks del panel de MP |
| `MERCADOPAGO_SUCCESS_URL`, `..._FAILURE_URL`, `..._PENDING_URL` | Páginas HTTPS de retorno |
| `SENA_PAQUETE_SEGURIDAD` | Importe de la seña (por defecto `1000`) |

En el panel de MP, para el **QR** registrá además el webhook del tema *Order*:
`https://api.tudominio.com/mobile/pagos/mercadopago/webhook`.
Verificá en sandbox que la firma de ambos webhooks valide con el mismo secreto.

### 2.5 Correo

`SMTP_HOST`, `SMTP_PORT` (587), `SMTP_USER`, `SMTP_PASSWORD`, `CORREO_REMITENTE`,
`PASSWORD_RESET_URL` (`https://tudominio.com/auth/reset-password`),
`EMAIL_UNSUBSCRIBE_BASE_URL` (`https://api.tudominio.com/mobile/notificaciones/email/baja`)

### 2.6 Push, mapas y otros

| Variable | Valor |
| --- | --- |
| `EXPO_ACCESS_TOKEN` | Token de Expo (recomendado) |
| `GOOGLE_ROUTES_API_KEY` | Clave privada, solo backend |
| `OPENAI_API_KEY`, `OPENAI_LICENSE_MODEL` | Opcional |
| `WEB_FRONTEND_URL`, `EVENT_IMAGE_ALLOWED_HOSTS`, `SENTRY_PROJECT_URL` | Opcionales |
| `MONEDA_CODIGO_ACTIVA` | `ARS` |
| `RUTA_COMPARTIDA_VERSION_ACTUAL`, `..._VERSION_MINIMA`, `..._URL_ACTUALIZACION` | Control de versiones |
| `WEB_CONCURRENCY`, `DATABASE_POOL_*` | Con 2+ procesos, definir `CHAT_PUBSUB_DATABASE_URL` (conexión directa, puerto 5432) |

No definas en producción: `SEED_DEMO_ALLOW_REMOTE`, `PILOT_SEED_*`, `ALLOW_LEGACY_ACCESS_TOKENS=true`, `ALLOW_EXPO_GO_APPLE_AUTH=true`.

## 3. Variables de la app (EAS, entorno `production`)

| Variable | Valor |
| --- | --- |
| `EXPO_PUBLIC_API_BASE_URL` | URL HTTPS de la API (revisá `mobile/src/core/config/ResolverUrlBase.ts` para el formato) |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | OAuth |
| `EXPO_PUBLIC_APP_LINK_DOMAIN` | `tudominio.com` |
| `EXPO_PUBLIC_TERMINOS_URL`, `EXPO_PUBLIC_PRIVACIDAD_URL` | Páginas legales HTTPS (las exigen las tiendas) |
| `GOOGLE_MAPS_ANDROID_API_KEY`, `GOOGLE_MAPS_IOS_API_KEY` | Restringidas por paquete y firma |
| `GOOGLE_SERVICES_JSON` | Variable de tipo **archivo** con `google-services.json` de Firebase |

`EXPO_PUBLIC_SEED_MODE` debe quedar **sin definir** (muestra datos de demostración).

## 4. Notificaciones push

1. **Android:** creá la app `com.nicocesolari.rutacompartida` en Firebase, descargá `google-services.json`, cargalo en EAS y subí la clave FCM V1 con `eas credentials`.
2. **iOS:** activá *Push Notifications* en el App ID y generá la clave APNs con `eas credentials`.
3. Backend: `RUTA_COMPARTIDA_PUSH_HABILITADO=true` y el **worker corriendo** (sin worker no sale ninguna push).
4. Probá en un teléfono físico (no funciona en Expo Go).

El repo tiene carpetas `ios/` y `android/` versionadas: los cambios de `app.json` no siempre se aplican solos. Revisá el proyecto nativo después de cambiarlos.

## 5. Desplegar el backend

```bash
cd backend
pip install -r requirements.txt
python migrate.py                  # siempre antes de levantar
uvicorn app:app --host 127.0.0.1 --port 8102
python worker.py                   # proceso aparte
```

Usá systemd (u otro supervisor) para API y worker, y Caddy para HTTPS (`infra/caddy/Caddyfile.example`).
Controlá `/health/live` y `/health/ready` (confirmá el prefijo en tu despliegue). Activá backups en Supabase y probá restaurarlos.

Para links de la app, publicá en tu dominio `/.well-known/assetlinks.json` y `/.well-known/apple-app-site-association`.

## 6. Compilar la app

```bash
cd mobile
npm ci
cd ios && pod install && cd ..
eas build --platform all --profile production
eas submit --platform all
```

## 7. Pruebas obligatorias antes de publicar (teléfono real)

- [ ] Registro por correo, Google y Apple; recuperación de contraseña
- [ ] Publicar, buscar, reservar, aceptar, cancelar y finalizar un viaje
- [ ] Cargar alias/CBU como conductor
- [ ] Vincular Mercado Pago, cobrar por QR y confirmar que el pago se acredita
- [ ] Seña de paquete: pago, webhook y reintegro
- [ ] Push recibida con la app abierta, en segundo plano y cerrada; que deje de llegar al cerrar sesión
- [ ] Chat, adjuntos y ubicación
- [ ] Eliminar cuenta

## 8. Pendientes conocidos (bloquean la salida)

1. **Tests en rojo.** Hay unos 200 en el backend y 80 en la app. Muchos usan tablas o pantallas viejas, pero no están todos revisados.
2. **A revisar primero (dinero):** importes con monedas sin decimales, conversión de filas viejas con centavos en `0`, estado de reintegros en proceso y baja de cuenta con señas pagadas.
3. **Cobros reales sin probar.** No se ejecutó ninguna operación contra Mercado Pago.
4. **Push sin probar en un dispositivo.**
5. **Ubicación en segundo plano desactivada:** el seguimiento solo funciona con la pantalla abierta.
6. **Legal:** revisar con un profesional términos, privacidad (DNI, licencias, ubicación) y encuadre del viaje compartido pago.
