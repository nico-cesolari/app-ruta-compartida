# Configuración local y resolución de inicio de sesión

## Una sola fuente de entorno

La raíz del proyecto es la única fuente de configuración: `.env`. El paquete incluye `.env.example`; si `.env` no existe, `preparar_entorno.sh` lo crea desde esa plantilla. No uses en paralelo `backend/.env` o `mobile/.env.local`. El lanzador fuerza la URL de la API local al iniciar Expo, para que una URL antigua de Render no desvíe las peticiones. En cada ejecución también agrega a `ALLOWED_HOSTS` la IP LAN detectada y los hosts loopback, sin modificar el archivo ni utilizar comodines.

## Primera ejecución

```bash
./preparar_entorno.sh
./iniciar_todo.sh
```

La preparación requiere Python 3.12 y Node.js 22.13+. Instala dependencias; no instala ni inicia Docker. El arranque inicia la API, el worker y Expo Development Client.

## Conservar las cuentas existentes de Supabase

El ZIP no incluye archivos `.env` privados ni una copia de la base de datos. Para seguir usando las cuentas que ya están en Supabase:

1. En el proyecto anterior, guardá una copia segura del `.env` ubicado en la raíz del proyecto.
2. Copiá ese archivo completo a la raíz de esta carpeta nueva **antes** de ejecutar `./preparar_entorno.sh`.
3. No copies `backend/.env` ni `mobile/.env.local`: eran configuraciones duplicadas y podían contradecirse.
4. En el `.env` nuevo, dejá `EXPO_PUBLIC_API_BASE_URL=` vacío. El lanzador usará la API local de tu Mac aunque el archivo viejo tuviera la dirección de Render.

Conservar el `.env` raíz completo es importante: además de `DATABASE_URL`, mantiene `JWT_SECRET` y las claves de cifrado, búsqueda y sesiones que permiten interpretar datos existentes. No regeneres ni reemplaces esas claves al reconectar la base anterior. El archivo raíz original de este proyecto ya apuntaba a PostgreSQL de Supabase.

**Actualización necesaria para evitar el límite de 15 clientes de Supabase:** si `DATABASE_URL` apunta a `HOST.pooler.supabase.com:5432`, reemplazá esa URI por la URI **Transaction Pooler** que Supabase muestra en Connect, con puerto `6543`. La API y el worker usan esa conexión para consultas normales. El puerto `5432` queda reservado para `CHAT_PUBSUB_DATABASE_URL` (Session Pooler) solo si necesitás distribuir `LISTEN/NOTIFY` entre instancias. El backend ahora impide iniciar consultas generales contra el Session Pooler para no repetir `EMAXCONNSESSION`. No cambies el usuario, contraseña ni nombre de base manualmente: copiá la URI exacta desde Supabase. Aplicá la misma corrección a `DATABASE_URL` en Render y en el `.env` local.

Si no tenés el `.env` anterior o querés empezar de cero, ejecutá la preparación sin copiarlo. Se creará una SQLite local vacía (`backend/app.db`), sin las cuentas de Supabase.

**Nunca ejecutes `./iniciar_todo.sh --seed` con la base real.** El seed es únicamente para una SQLite descartable de desarrollo.

## Google y Apple

- `GOOGLE_CLIENT_ID` queda vacío en `.env.example`. Copiá desde el gestor de secretos el ID público del cliente web del proyecto OAuth correcto. Si no está configurado, la API igual inicia; solamente el endpoint de Google responde HTTP 503.
- Para Google iOS, completá `GOOGLE_CLIENT_ID_IOS` y `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` con el identificador del cliente OAuth iOS si tu proyecto lo requiere. En Android registrá el paquete `com.nicocesolari.rutacompartida` y las huellas SHA-1 correspondientes al certificado del build.
- Apple usa como audiencia `com.nicocesolari.rutacompartida`, igual que el Bundle ID de `mobile/app.json`. Verificá también que Sign in with Apple esté habilitado en Apple Developer.

## Diagnóstico de conexión

```bash
curl -i http://127.0.0.1:8102/mobile/health
```

- Sin respuesta: la API local no está levantada o el puerto 8102 no está disponible.
- HTTP 200: la API local está respondiendo.
- La app informa la URL usada al iniciar Metro. En un iPhone debe ser `http://IP-LAN-DE-LA-MAC:8102/mobile`, nunca `localhost`.

El cliente distingue un rechazo de credenciales/proveedor durante `/auth/login`, `/auth/google` o `/auth/apple` de un 401 en una operación que requiere sesión.


### Sesiones anteriores durante migración QA

Si el iPhone conserva un access token emitido antes de `kid=k1`, podés habilitar temporalmente `ALLOW_LEGACY_ACCESS_TOKENS=true` en el backend `qa`. El backend solo acepta esta ventana en `development`, `qa` o `test`; nunca en `production`. Desactivala después de que los dispositivos renueven su sesión. No generes ni reemplaces `JWT_SECRET` cuando uses la base de datos existente.
