<!-- Archivo: docs/backend/cifrado-de-correos.md -->
# Protección de correos en la base de datos

El módulo de Identidad cifra los correos antes de guardarlos en las tablas
`usuarios`, `credenciales`, `registros_pendientes` y
`tokens_recuperacion_contrasena`.

## Cómo funciona

- AES-256-GCM cifra cada correo con un nonce aleatorio. Dos registros del
  mismo correo no tienen por qué guardar el mismo texto cifrado.
- Un HMAC-SHA-256 independiente se almacena en `email_hash` para búsquedas
  exactas, unicidad y autenticación sin comparar texto plano.
- La API descifra el correo al construir la sesión y la respuesta del perfil.
  La aplicación puede mostrar el correo real; la base no lo guarda legible.
- La migración de columnas y registros anteriores se ejecuta al inicializar
  el esquema y se puede repetir sin volver a cifrar filas que ya estén válidas.

## Claves versionadas

Producción utiliza claves independientes y versionadas por propósito:

- `EMAIL_ENCRYPTION_KEY_K1`: clave de cifrado AES-GCM.
- `EMAIL_LOOKUP_KEY_K1`: clave HMAC para construir `email_hash`.

Las dos claves deben ser aleatorias, de al menos 32 caracteres y distintas
entre sí y del resto de claves K1. No se derivan de `JWT_SECRET`. Este último
se conserva temporalmente para leer datos heredados durante la transición;
no debe usarse para nuevas escrituras cuando las claves K1 están configuradas.

La migración de datos antiguos debe leer con la clave heredada y volver a
cifrar/rehash con K1. Conservá el material previo en el gestor de secretos
hasta comprobar que no quedan registros cifrados con el formato anterior y
que login, recuperación y búsquedas exactas funcionan.

Nunca guardes claves en Git, logs o configuración del cliente móvil. Respaldá
`EMAIL_ENCRYPTION_KEY_K1` y `EMAIL_LOOKUP_KEY_K1`: perder cualquiera de ellas
puede impedir descifrar o localizar los correos protegidos.
