<!-- Archivo: mobile/src/modules/paquetes/README.md -->
# Módulo Paquetes

Administra solicitudes de envío asociadas a viajes, su seña de seguridad, la consulta de paquetes propios y recibidos, y las transiciones del conductor.

## Responsabilidades

- `domain/`: modelos y puerto de persistencia de paquetes.
- `application/`: solicitar, consultar, cancelar y gestionar paquetes recibidos.
- `data/`: adaptación HTTP y conversión de DTOs al modelo `PackageRequest`.
- `presentation/`: hooks para listas propias y recibidas, gestión de estados y tarjeta `PaqueteCard`.
- `index.ts`: API pública del módulo.

La bandeja de Reservas puede mostrar envíos recibidos junto a solicitudes de reserva, pero consulta y administra esos envíos mediante este módulo. La cronología combinada pertenece a Actividades.

La raíz `src/di/container.ts` conecta el adaptador HTTP y los casos de uso. Las pantallas consumen la API pública y los servicios inyectados.
