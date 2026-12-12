<!-- Archivo: docs/operaciones/seguimiento-de-viajes.md -->
# Seguimiento de viajes en Expo Go

## Componentes

- mobile/src/presentation/components/TripCard.tsx: tarjeta compacta y tokens de diseño.
- mobile/src/presentation/screens/PantallaSeguimientoViaje.tsx: mapa, ruta, marcador animado, panel inferior, ETA y controles del conductor.
- backend/viajes.py: WebSocket autenticado y endpoints de ubicación.

## Probar

Iniciá Docker y cargá los datos de prueba:

    ./preparar_entorno.sh
    ./iniciar_todo.sh --seed

Escaneá el QR de la terminal con Expo Go. La Mac y el teléfono deben compartir la red Wi-Fi. El teléfono usa la IP LAN de la Mac para llegar a la API móvil única en el puerto 8102; localhost solo funciona desde la propia computadora.

## Disponible en Expo Go

- El conductor comparte ubicación mientras la pantalla de seguimiento está abierta.
- El pasajero consulta posiciones por WebSocket y REST si el WebSocket no está conectado.
- El marcador interpola posiciones y muestra ETA solo cuando el backend entrega un valor válido.
- Al finalizar el viaje, el backend deja de publicar ubicaciones.
- La animación del QR tiene un QR vectorial de respaldo.

**Limitación:** Expo Go no permite ejecutar ni verificar el servicio de ubicación en segundo plano de una app nativa propia. Durante las pruebas, mantené abierta la pantalla de seguimiento. Este flujo no lanza Xcode, Gradle ni compilaciones nativas.

## API de ubicación

Todos los endpoints HTTP requieren el JWT normal de Ruta Compartida:

- POST /viajes/{viaje_id}/seguimiento/iniciar: conductor habilitado.
- POST /viajes/{viaje_id}/ubicacion: publica posición mientras el viaje no esté finalizado.
- GET /viajes/{viaje_id}/ubicacion y GET /viajes/{viaje_id}/seguimiento: estado del seguimiento.
- POST /viajes/{viaje_id}/finalizar: finaliza viaje y seguimiento.

WebSocket: /mobile/ws/viajes/{viaje_id}/ubicacion. El backend valida al conductor y las reservas aceptadas antes de emitir posiciones.
