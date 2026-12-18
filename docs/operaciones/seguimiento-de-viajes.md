<!-- Archivo: docs/operaciones/seguimiento-de-viajes.md -->
# Seguimiento de viajes en Ruta Compartida

## Componentes

- `mobile/src/presentation/screens/PantallaSeguimientoViaje.tsx`: mapa, ruta, marcador animado, panel inferior, ETA y controles del conductor.
- `backend/modulos/viajes/`: endpoints HTTP y WebSocket autenticados para el seguimiento.

## Probar

Prepará e iniciá la aplicación desde la raíz:

```bash
./preparar_entorno.sh
./iniciar_todo.sh
```

Escaneá el QR de la terminal con **Ruta Compartida Development Client**. La Mac y el teléfono deben compartir la red Wi-Fi. El teléfono usa la IP LAN de la Mac para llegar a la API móvil en el puerto 8102; `localhost` solo funciona desde la propia computadora.

## Comportamiento

- El conductor comparte ubicación según los permisos y capacidades del cliente nativo instalado.
- El pasajero consulta posiciones por WebSocket y REST si el WebSocket no está conectado.
- El marcador interpola posiciones y muestra ETA solo cuando el backend entrega un valor válido.
- Al finalizar el viaje, el backend deja de publicar ubicaciones.
- La animación del QR tiene un QR vectorial de respaldo.

## API de ubicación

Todos los endpoints HTTP requieren el JWT normal de Ruta Compartida:

- `POST /viajes/{viaje_id}/seguimiento/iniciar`: conductor habilitado.
- `POST /viajes/{viaje_id}/ubicacion`: publica posición mientras el viaje no esté finalizado.
- `GET /viajes/{viaje_id}/ubicacion` y `GET /viajes/{viaje_id}/seguimiento`: estado del seguimiento.
- `POST /viajes/{viaje_id}/finalizar`: finaliza viaje y seguimiento.

WebSocket: `/mobile/ws/viajes/{viaje_id}/ubicacion`. El backend valida al conductor y las reservas aceptadas antes de emitir posiciones.
