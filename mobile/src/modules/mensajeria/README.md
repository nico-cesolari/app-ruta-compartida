<!-- Archivo: mobile/src/modules/mensajeria/README.md -->
# Módulo Mensajería

Mensajería concentra el transporte en tiempo real y el contrato de eventos de chat.

- `domain/`: tipos compartidos por conversaciones.
- `application/`: interpretación segura de payloads WebSocket.
- `presentation/`: hook de conexión, reconexión, presencia y sondeo de respaldo.
- `index.ts`: API pública del módulo.

El hook recibe URL y lector de token mediante `ServiciosChatEnTiempoReal`; no importa
el contenedor global ni decide cómo se cargan las conversaciones. La pantalla y la
raíz de composición conservan los efectos globales de la aplicación.
