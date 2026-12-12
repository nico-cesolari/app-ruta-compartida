<!-- Archivo: docs/backend/seguridad-de-autenticacion.md -->
# Seguridad de autenticación

## Límites de solicitudes

Los límites de autenticación se guardan en `limites_autenticacion` mediante la
fachada de persistencia. En producción, todas las instancias deben compartir
la misma base PostgreSQL para compartir los contadores y los bloqueos
transaccionales. No dependen de memoria local ni usan la IP del proxy como
identidad de usuario.

Los endpoints de correo aplican un límite por identidad y otro por IP cuando
puede resolverse de forma confiable. Google y Apple siguen el mismo esquema.
Las claves se guardan como HMAC; no se persisten emails ni direcciones IP en
texto plano.

## Proxies inversos

La aplicación no confía en `X-Forwarded-For` por defecto. Si la API está detrás
de un proxy inverso o load balancer, configurá `TRUSTED_PROXY_IPS` con las
direcciones o redes CIDR exactas de los proxies que se conectan directamente
a la API:

```dotenv
TRUSTED_PROXY_IPS=10.20.0.0/16,2001:db8:1234::/48
```

Usá los rangos reales de tu infraestructura; los valores anteriores son solo
un ejemplo documental y no deben copiarse a producción. La IP del cliente se
resuelve recorriendo `X-Forwarded-For` desde el proxy más cercano hacia atrás,
y solo mientras cada salto sea confiable. Si el peer inmediato no pertenece
a una red declarada, se ignora la cabecera y se usa la IP de la conexión.

No agregues `0.0.0.0/0` ni `::/0` a `TRUSTED_PROXY_IPS`: eso permitiría que
cualquier cliente falsifique su IP de origen y evada los límites.

## Acceso al panel administrativo

En producción el panel no acepta una contraseña compartida en
`SUPPORT_ADMIN_TOKEN`. Requiere `SUPPORT_ADMIN_ACCOUNTS_JSON`, con hasta 25
cuentas individuales. Cada cuenta contiene un usuario, un hash Argon2id y un
secreto TOTP Base32. El login valida contraseña y código temporal de seis
dígitos; la sesión JWT se almacena además en `sesiones_admin` y se comprueba
contra la base en cada solicitud. Cerrar sesión revoca su `jti` en el servidor.

Para generar una credencial individual:

```bash
cd backend
python generar_credenciales_admin.py operador
```

El generador solicita la contraseña de forma interactiva, imprime un hash
Argon2id, una clave TOTP y una URI `otpauth://` para registrar la cuenta en
una aplicación autenticadora. Copiá solo `usuario`, `password_hash` y
`totp_secret` al arreglo JSON de `SUPPORT_ADMIN_ACCOUNTS_JSON`, y guardá el
valor completo mediante el gestor de secretos del entorno. No lo publiques
en Git ni en logs.

Ejemplo estructural (valores ficticios; no es una credencial válida):

```json
[
  {
    "usuario": "operador",
    "password_hash": "$argon2id$v=19$m=65536,t=3,p=4$...",
    "totp_secret": "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"
  }
]
```

`SUPPORT_ADMIN_TOKEN` y `DASHBOARD_ADMIN_USER` siguen disponibles únicamente
para desarrollo local y compatibilidad. Si `APP_ENV=production`, el arranque
falla cuando no existe al menos una cuenta individual configurada. Los
secretos TOTP deben distribuirse por canal seguro y cada operador debe tener
su propia cuenta; no compartas el mismo secreto entre personas.

## Sesiones

Los JWT de acceso duran **15 minutos** e incluyen `tv` (`token_version`).
El endpoint de refresh rota el token de larga duración: cada uso invalida el
token anterior, mantiene la familia de sesión y detecta reutilización. Logout,
borrado de cuenta y cambios que revocan sesiones invalidan tokens anteriores.
El WebSocket de seguimiento usa la misma autenticación central y no decodifica
JWT por su cuenta.

Las claves ya están separadas por propósito y versión K1:
- access JWT: `ACCESS_TOKEN_SIGNING_KEY_K1`
- panel administrativo: `ADMIN_JWT_SIGNING_KEY_K1`
- cifrado e índice de correo: `EMAIL_ENCRYPTION_KEY_K1`, `EMAIL_LOOKUP_KEY_K1`
- códigos de verificación, refresh, rate limits y URLs privadas: sus respectivas
  variables `*_KEY_K1`.
- huellas HMAC de orígenes para alertas de seguridad:
  `SECURITY_EVENT_HASH_KEY_K1`.

En producción cada variable K1 es obligatoria, de al menos 32 caracteres y
distinta de las demás y de `JWT_SECRET`. Este último se conserva durante la
migración para leer formatos y sesiones heredadas; no lo rotes ni elimines
hasta completar la rotación.
## Vinculación de cuentas entre proveedores

Google, Apple y correo/contraseña no se fusionan automáticamente por compartir
una dirección de correo. Una coincidencia de email no demuestra por sí sola
que la persona controla ambas identidades. La cuenta activa conserva un único
índice HMAC de correo; el índice único rechaza una segunda cuenta activa con
la misma dirección. Los duplicados históricos se ponen en cuarentena sin
fusionar sesiones, reservas, pagos ni perfiles.

Ante una colisión OAuth, la API responde **409** y no crea una segunda cuenta.
La persona debe iniciar sesión con el proveedor con el que creó la cuenta
original. Si perdió ese acceso, debe contactar soporte para una verificación
de titularidad antes de cualquier recuperación o vinculación manual. No hay
un flujo de autovinculación en la aplicación; la API no debe prometerlo ni
vincular identidades solo por coincidencia de correo.

## Datos incluidos en tokens y revisión de licencias

Los JWT de acceso son firmados, pero su contenido no está cifrado. Por eso no
incluyen el email ni otros datos personales: contienen únicamente el
identificador de sujeto (sub), la versión revocable (tv), emisión (iat) y
vencimiento (exp).

La IA de licencias solo extrae datos visibles y no certifica autenticidad ni
titularidad. Un análisis positivo deja el estado **pendiente**; el rol
conductor solo se habilita después de una revisión humana registrada con
revisor, fecha y motivo.

Los canales WebSocket de chat vuelven a validar periódicamente el JWT y
comprueban otra vez participación, bloqueos y amistad activa. Las operaciones
REST de lectura y escritura aplican las mismas reglas.
Los eventos del WebSocket de chat también tienen un límite persistente de
120 eventos por usuario por minuto. Se comparte la tabla de contadores entre
workers y la clave de identidad se almacena como HMAC, no como identificador
en claro. Al superar el límite, el servidor cierra el canal con código 4429.
