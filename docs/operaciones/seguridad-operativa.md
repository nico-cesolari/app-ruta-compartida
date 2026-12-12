<!-- Archivo: docs/operaciones/seguridad-operativa.md -->
# Seguridad operativa de Ruta Compartida

Este documento describe los controles añadidos al backend y los límites reales del monitoreo. Las alertas son señales para investigar; por sí solas no demuestran que una cuenta o un servidor hayan sido comprometidos.

## Detección automática

El backend genera eventos persistentes ante patrones agregados por origen:

| Señal | Umbral | Severidad |
|---|---:|---|
| Respuestas 401/403 | 8 en 5 minutos | Alta |
| Rutas inexistentes (404 sin endpoint) | 15 en 2 minutos | Media |
| Rate limit (429) | 3 en 15 minutos | Alta |
| Errores del servidor (5xx) | 8 en 5 minutos | Media |
| Contraseña administrativa incorrecta | 5 en 15 minutos | Alta |
| Límite de acceso administrativo activado | 1 evento | Alta |
| Acceso a rutas de archivos sensibles o traversal | 1 evento | Alta |

Las alertas aparecen en **Panel técnico → Alertas de seguridad**. Se actualizan junto al resto del panel cada 20 segundos y pueden generar notificaciones del navegador después de que el administrador habilita el permiso. Las notificaciones del navegador solo funcionan mientras el panel permanece abierto y el navegador las admite; no son notificaciones push ni un servicio de guardia 24/7.

El sistema agrupa por una huella HMAC del origen. No guarda la dirección IP original, credenciales, tokens, cookies, cuerpos HTTP ni query strings. La alerta conserva metadatos limitados (tipo, severidad, ruta de plantilla o marcador de ruta no encontrada, método, estado HTTP, Request ID y fecha). Los eventos se conservan hasta 90 días; los contadores temporales se depuran después de 24 horas y se aplica un enfriamiento de 15 minutos para evitar alertas repetidas.

Una ruta con patrón sospechoso no se almacena como ruta cruda: se registra como no encontrada, para no conservar segmentos arbitrarios que pudieran contener datos.

## Controles del backend

- El endpoint de alertas y su acción de revisión requieren la misma sesión administrativa firmada que el resto del panel.
- La autenticación administrativa de producción usa cuentas individuales, hashes Argon2id, segundo factor TOTP y limitación de intentos. Las sesiones quedan registradas en base de datos y se revocan al cerrar sesión. La credencial única `SUPPORT_ADMIN_TOKEN` se conserva solo como compatibilidad de desarrollo.
- El middleware agrega cabeceras defensivas: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Resource-Policy` y `Cross-Origin-Opener-Policy`. Agrega HSTS cuando la solicitud llega al backend con esquema HTTPS.
- La documentación interactiva de FastAPI y OpenAPI solo se publica en entornos `development` y `test`.
- `ALLOWED_HOSTS` permite activar validación del encabezado Host con una lista explícita.
- CORS sigue cerrado por defecto. Las IPs reenviadas solo se aceptan cuando el proxy está declarado en `TRUSTED_PROXY_IPS`.

## Configuración obligatoria en producción

1. Definir `APP_ENV=production`.
2. Configurar `ALLOWED_HOSTS` con los dominios reales de la API, separados por coma. No incluir comodines.
3. Configurar `TRUSTED_PROXY_IPS` solo con los CIDR exactos de los proxies que controlás. Nunca usar `0.0.0.0/0`.
4. Servir la API exclusivamente detrás de HTTPS y terminar TLS en un proxy confiable.
5. Configurar las claves dedicadas `*_KEY_K1` del backend en un gestor de secretos, con valores aleatorios y distintos por propósito.
6. Configurar `SUPPORT_ADMIN_ACCOUNTS_JSON` con cuentas individuales, hashes Argon2id y secretos TOTP únicos. El uso de `SUPPORT_ADMIN_TOKEN` se limita a desarrollo; producción rechaza el arranque sin cuentas MFA.
7. Mantener el acceso al puerto de la API restringido por firewall o red privada cuando exista un proxy frontal.

Para desarrollo local, dejá `ALLOWED_HOSTS` vacío; al publicar, completalo con los hosts del despliegue. Un valor incorrecto puede bloquear tráfico legítimo, por lo que debe probarse desde el entorno real.

## Alcance y limitaciones

El detector actual identifica patrones de abuso a nivel HTTP y del acceso administrativo. No inspecciona contenido privado ni realiza análisis de comportamiento de cada pasajero/conductor; tampoco detecta por sí solo malware, vulnerabilidades de dependencias, ataques distribuidos desde muchas IPs, caídas nativas de la app, ni garantiza que una alerta sea una intrusión real. No reemplaza un WAF, protección DDoS, escaneo de dependencias, copias de seguridad, pruebas de penetración, ni monitorización externa.

Para recibir avisos cuando el panel esté cerrado hace falta integrar un canal adicional (por ejemplo, correo operativo o un proveedor de push) y configurar sus credenciales. No se habilita un envío externo sin una dirección o proveedor validado.


## Seguridad de la comunidad y revisión de conductores

El panel privado incluye el apartado **Seguridad y comunidad** con tres vistas: reclamos de soporte, reportes de mensajes y conductores en revisión.

- Los reportes de mensajes se vinculan al autor del mensaje reportado, no a quien lo denunció. El panel identifica si esa cuenta tiene el rol conductor y conserva la ocultación de payloads de ubicación.
- Los conductores se priorizan por señales verificables de la base: reportes recibidos y pendientes (90 días), bloqueos recibidos (90 días) y calificaciones recibidas como conductor (180 días). Los bloqueos que el propio conductor realizó se muestran por separado y no aumentan su prioridad.
- La bandeja de reclamos presenta métricas de casos abiertos, casos de seguridad y prioridades altas/urgentes, además de filtro por estado.
- Un ticket de soporte guarda a la persona que lo envió. No se usa ese identificador como si fuera la persona denunciada. Los reclamos generales se mantienen en su bandeja hasta que el equipo determine a quién corresponde asociarlos.
- La prioridad (alta, media, normal) solo organiza una revisión humana. No es una declaración de culpabilidad y no ejecuta suspensiones ni bloqueos automáticos.
