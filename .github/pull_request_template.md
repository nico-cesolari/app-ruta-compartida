<!-- Archivo: .github/pull_request_template.md -->
## Resumen
<!-- Qué problema resuelve este cambio y por qué. -->

## Alcance
- [ ] Aplicación móvil
- [ ] Backend / API
- [ ] Web pública
- [ ] Dashboard administrativo
- [ ] Docker / infraestructura
- [ ] Documentación

## Persistencia y migraciones
- [ ] No modifica el esquema ni requiere migraciones.
- [ ] Incluye migración idempotente revisada y pruebas, si modifica el esquema.
- [ ] No ejecuta seeds ni resets sobre la base compartida.

## Seguridad y privacidad
- [ ] No agrega credenciales, tokens, claves privadas ni datos personales.
- [ ] No incluye archivos .env reales, bases, backups, logs ni dumps.
- [ ] No agrega variables EXPO_PUBLIC_* o VITE_* que contengan secretos.
- [ ] No monta rutas personales del host ni el socket Docker.
- [ ] No cambia permisos de usuarios ni controles de autorización sin pruebas.

## Validaciones
- [ ] Pruebas automatizadas del área modificada.
- [ ] Pruebas de backend ejecutadas o motivo documentado.
- [ ] Typecheck / lint / build correspondiente ejecutado.
- [ ] Gitleaks ejecutado localmente si el cambio afecta código, configuración o dependencias.
- [ ] Probado contra datos sintéticos; no se usaron datos reales.
- [ ] Revisé los cambios y no incluí información privada.

**Comandos ejecutados y resultado:**

<!-- Pegá los comandos y resumí el resultado. No incluyas secretos ni datos personales. -->

## Riesgos y despliegue
- ¿Requiere migraciones? ¿Cuáles?
- ¿Cambia variables de entorno, permisos, endpoints o integraciones?
- ¿Necesita una acción de despliegue o configuración externa?
- ¿Cómo se revierte el cambio si falla?

## Evidencia
<!-- Capturas o pasos de reproducción con datos sintéticos; nunca uses información privada. -->
