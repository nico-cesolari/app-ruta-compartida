<!-- Archivo: docs/backend/panel-de-soporte.md -->
# API de soporte y administración de Ruta Compartida

Este paquete incluye el módulo de soporte del backend y sus rutas administrativas bajo `/mobile/soporte`. **No incluye un panel web administrativo React/Vite**: el ZIP contiene únicamente la app móvil y la API que necesita.

## Funciones del backend

- Recepción y seguimiento de reclamos y solicitudes de mejora enviados desde la app móvil.
- Gestión de estados, prioridades, respuestas y notas internas de tickets.
- Reportes de mensajes y operaciones de revisión.
- Consultas administrativas de viajes, reservas, usuarios y alertas de seguridad.
- Métricas agregadas y diagnóstico técnico sin exponer credenciales ni información sensible innecesaria.

Las rutas administrativas requieren una sesión y rol autorizados. Las cuentas administrativas de producción se configuran con `SUPPORT_ADMIN_ACCOUNTS_JSON`, contraseñas Argon2id y segundo factor TOTP; no se debe habilitar un token compartido en producción.

## Desarrollo local

La API se inicia junto con el worker desde la raíz del proyecto:

```bash
./preparar_entorno.sh
./iniciar_todo.sh
```

El chequeo de salud está disponible en `http://127.0.0.1:8102/mobile/health`. Los logs quedan en `.logs/api.log` y `.logs/worker.log`.

## Seguridad

- Usá secretos K1 independientes en producción y guardalos en un gestor de secretos.
- No compartas `.env` ni copies credenciales privadas al repositorio.
- Las mutaciones administrativas deben conservar trazabilidad y requieren autorización explícita.
- Los reportes muestran solo el contexto asociado al mensaje denunciado, no la conversación completa.
- La prioridad de un reporte organiza una revisión humana; no constituye una declaración de culpabilidad ni ejecuta suspensiones automáticas.
