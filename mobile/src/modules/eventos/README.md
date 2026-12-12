<!-- Archivo: mobile/src/modules/eventos/README.md -->
# Módulo Eventos

Eventos es un módulo vertical del monolito móvil. Mantiene catálogo, filtros de dominio,
detalle con viajes asociados y creación sin depender de pantallas globales ni de un
servicio desplegado aparte.

## Capas

- `domain/`: modelos propios y puerto `EventoRepository`.
- `application/`: listar, consultar detalle y crear, con validación esencial.
- `data/`: adaptador HTTP que traduce DTOs de `ViajesApi` al modelo del módulo.
- `presentation/`: pantalla que recibe servicios por inyección; no importa `container`
  ni conoce DTOs HTTP.

`src/di/container.ts` conecta el adaptador y los casos de uso. La navegación antigua
conserva una fachada delgada para mantener compatibilidad mientras el resto de pantallas
migra al mismo patrón.
