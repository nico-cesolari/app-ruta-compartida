<!-- Archivo: PILOTO_TRAZABILIDAD.md -->
# Preparación del piloto: trazabilidad de un primer viaje

## Funcionalidades que se conservan

1. Registro e inicio de sesión.
2. Publicación del viaje por el conductor.
3. Generación y envío del enlace compartido por WhatsApp.
4. Solicitud y aceptación de una reserva.
5. Registro del punto de encuentro de una reserva aceptada.
6. Inicio del viaje con confirmación de seguridad.
7. Seguimiento GPS del conductor en primer plano, con WebSocket y consulta HTTP de respaldo.
8. Finalización del viaje y generación del QR de cobro por pasajero mediante Mercado Pago.

## Funcionalidades desactivadas durante el piloto

- **GPS en segundo plano:** el hook no inicia tareas nativas y se quitaron los permisos de segundo plano. El conductor debe mantener abierta la pantalla de seguimiento. El GPS en primer plano sigue activo.
- **Push remoto de Expo:** el móvil no solicita permisos ni registra tokens. El backend no encola ni entrega push con `RUTA_COMPARTIDA_PUSH_HABILITADO=false`. La bandeja interna de notificaciones sigue funcionando.

## Integraciones que se conservan

- **Google Maps SDK Android:** se mantiene porque `MapaSeguimientoViaje` muestra el recorrido y la posición del vehículo. Para que el mapa se dibuje en Android sigue haciendo falta `GOOGLE_MAPS_API_KEY`.
- **Google Routes API:** queda opcional. Sin `GOOGLE_ROUTES_API_KEY`, el backend estima distancia y ETA en línea recta. No hace falta configurar la clave para el primer piloto.
- **GPS en primer plano:** se conserva y pide permiso cuando el conductor inicia el seguimiento.
- **Mercado Pago:** se conserva para el QR real; requiere que el conductor vincule su cuenta por OAuth y que estén configurados los secretos y el webhook correspondientes.
- **Geocodificación del punto de encuentro:** se conserva. Si no logra resolver coordenadas, igual se guarda el texto del punto; los avisos automáticos de cercanía pueden no estar disponibles.

## Pendientes detectados que no se alteran

- La página pública de viajes compartidos presenta el viaje, pero en la versión revisada no ofrece directamente el botón de reserva web. El enlace compartido necesita completar ese paso hacia el portal.
- La ruta `/portal` sigue detrás del desbloqueo local `rc_riddle_solved`; hay que resolver esa barrera para que el pasajero llegue al portal desde el enlace sin depender del acertijo.
- El portal web ya contiene el endpoint de solicitud de reserva, pero no recibe todavía el ID del viaje compartido para reservar directamente ese recorrido. Es un ajuste funcional separado de esta limpieza.
- En staging/producción el modo piloto puede bloquear publicación, reservas y seguimiento. Para una prueba real hay que usar una base de QA aislada y configurar `RUTA_COMPARTIDA_MODO_PILOTO=false` solo en ese entorno.
- Para probar cobros reales, cada conductor debe vincular Mercado Pago desde Métodos de cobro. No alcanza con guardar un alias, tarjeta o link.

## Alcance de este cambio

No se eliminan módulos ni dependencias. No se modifica la persistencia de viajes, reservas, puntos de encuentro, ubicación, pagos ni autenticación. Los archivos binarios y los formatos con esquema estricto no admiten un encabezado seguro y quedan sin modificar. El aplicador no ejecuta instalaciones, migraciones, `git add`, commits ni pushes.
