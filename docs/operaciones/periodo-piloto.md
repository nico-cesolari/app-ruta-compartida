<!-- Archivo: docs/operaciones/periodo-piloto.md -->
# Período piloto de Ruta Compartida

## Comportamiento

Al resolver el acertijo de la portada, la web navega a `/portal` y monta el portal de usuarios de Ruta Compartida, no una pantalla promocional de espera.

Durante el piloto se pueden usar los flujos de cuenta y configuración:

- Registro, inicio y cierre de sesión.
- Edición del perfil.
- Roles de pasajero y conductor.
- Carga y administración de vehículos.
- Registro de licencia y validaciones de identidad permitidas.
- Preferencias de presentación y búsqueda.

Se persisten datos personales reales de la persona que se registra: cuenta, perfil, roles, documentos necesarios para identidad, vehículos y preferencias. En la web, tema y radio de búsqueda se guardan en el navegador vinculados a la cuenta; en móvil, las preferencias generales permanecen en el dispositivo mediante AsyncStorage. No se sincronizan automáticamente entre dispositivos.

La sección Comunidad muestra únicamente perfiles de conductores y vehículos ficticios, marcados como perfiles de muestra. Esos perfiles no tienen credenciales para iniciar sesión y la respuesta pública no expone correo, patente, licencias, calificaciones ni métricas privadas.

## Operaciones deshabilitadas

Durante el período piloto no se crean ni se exponen recorridos o viajes, sean reales o de demostración. Las búsquedas, el detalle directo de un viaje y las consultas de eventos quedan bloqueados desde el backend. Tampoco se crean reservas, solicitudes de viaje, mensajes, notificaciones de negocio, paquetes, pagos, cobros, seguimiento, tickets ni historial funcional del usuario.

La auditoría de actividad de usuario y la telemetría HTTP persistente están desactivadas durante el piloto. Se conserva únicamente la detección de solicitudes sospechosas para proteger la API; una señal de seguridad no se presenta como actividad ni como historial de uso.

El backend aplica la restricción aunque un cliente antiguo o una llamada directa intente invocar los endpoints bloqueados. El bloqueo no depende de que los botones estén ocultos en la web.

## Cargar perfiles ficticios

Ejecutar una sola vez después de aplicar las migraciones y sobre la misma base de datos que utiliza la API:

```bash
docker compose --profile piloto run --rm seed-piloto
```

El servicio requiere `PILOT_SEED_ENABLE=true`, activa el modo piloto y verifica al finalizar que existan dos perfiles ficticios y dos vehículos, con cero viajes y cero eventos del escenario piloto. No crea credenciales, reservas, pagos, conversaciones, notificaciones ni actividad. Es idempotente para los identificadores `piloto-demo-*` y limpia únicamente el antiguo escenario piloto; no borra datos reales ni registros de otras cuentas.

No usar `./iniciar_todo.sh --seed` durante el piloto: ese seed es para desarrollo interno y carga recorridos y otros datos ficticios.

Para PostgreSQL/Supabase, primero seleccionar una base de piloto aislada y configurar explícitamente `PILOT_SEED_ALLOW_REMOTE=true`. No ejecutar el seed remoto contra una base productiva que contenga operaciones reales.

## Salida del piloto

El modo se activa por defecto en producción/staging y se puede forzar con:

```dotenv
RUTA_COMPARTIDA_MODO_PILOTO=true
```

Cuando comience la operación real, configurar:

```dotenv
RUTA_COMPARTIDA_MODO_PILOTO=false
```

Reiniciar API y worker para que ambos procesos lean el mismo estado. La salida del piloto habilita las operaciones normales; no elimina cuentas, perfiles, roles, licencias ni vehículos creados durante la prueba.
