<!-- Archivo: mobile/src/modules/soporte/README.md -->
# Módulo Soporte móvil

El módulo es dueño del catálogo de ayuda, la preparación de datos reportables y el
registro de solicitudes desde la aplicación móvil. Se ejecuta dentro del mismo bundle
React Native y no crea un servicio independiente.

## Capas

- `domain/`: motivos, preguntas frecuentes, tipos de ticket y contratos de lectura.
- `application/`: catálogo, conversiones de motivos y caso de uso de registro.
- `data/`: adaptación del gateway HTTP y mapeo de datos de Viajes al modelo reportable.
- `presentation/`: hook que coordina carga de viajes, formulario y envío; no conoce el contenedor.
- `index.ts`: API pública consumida por la pantalla y la raíz de composición.

## Integraciones

La raíz `src/di/container.ts` construye `RegistrarTicketSoporteUseCase` con
`TicketSoporteRepositoryHttp`. La presentación recibe el caso de uso mediante
`useServiciosAyudaSoporte`; no arma URLs, no lee tokens y no ejecuta fetch directamente.

El módulo reutiliza los endpoints actuales de `/soporte/tickets` y conserva el contrato
de solicitud. Los datos de viaje se reciben mediante tipos mínimos propios del módulo,
sin exponer DTOs del transporte a la presentación.
