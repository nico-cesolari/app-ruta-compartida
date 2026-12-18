<!-- Archivo: docs/operaciones/periodo-piloto.md -->
# Modo piloto de Ruta Compartida

## Restricciones funcionales

El modo piloto se controla desde el backend con `RUTA_COMPARTIDA_MODO_PILOTO`. Cuando está activo, la API aplica las restricciones aunque un cliente antiguo o una llamada directa intente invocar endpoints bloqueados. La seguridad no depende de ocultar botones en la app.

Según la configuración del entorno, pueden mantenerse disponibles los flujos de cuenta y configuración:

- Registro, inicio y cierre de sesión.
- Edición del perfil y selección de roles.
- Administración de vehículos y verificaciones de identidad habilitadas.
- Preferencias locales de presentación y búsqueda.

Las operaciones deshabilitadas por la política piloto incluyen publicación/búsqueda de viajes, reservas, mensajes, pagos, paquetes, seguimiento y otras operaciones de negocio que el backend bloquee explícitamente.

## Configuración

En un entorno de prueba aislado, el modo puede controlarse con:

```dotenv
RUTA_COMPARTIDA_MODO_PILOTO=true
```

Para habilitar la operación normal, usá:

```dotenv
RUTA_COMPARTIDA_MODO_PILOTO=false
```

Reiniciá API y worker para que ambos procesos lean el mismo estado. No cambies esta variable en una base que esté operando como piloto sin revisar primero las operaciones y datos afectados.

## Datos de prueba

Usá `./iniciar_todo.sh --seed-only` únicamente contra una SQLite local descartable. No ejecutes seeds contra una base real de Supabase o producción.
