<!-- Archivo: mobile/src/modules/actividades/README.md -->
# Módulo Actividades

Agrupa la cronología visible que combina información de distintos módulos sin apropiarse de sus datos ni de sus reglas de escritura.

## Responsabilidades

- Recibir reservas y envíos ya consultados por sus módulos propietarios.
- Normalizar fechas y construir una cronología ordenada.
- Excluir registros de demostración cuando corresponde.
- Filtrar por texto, estado y fecha de actividad.
- Mantener contratos genéricos para no depender de DTOs ni repositorios concretos.
- Proveer el hook de presentación que deriva la cronología y sus filtros.
- Renderizar cada actividad con un componente propio, delegando las tarjetas específicas a Reservas y Paquetes.

## Límites

- Reservas conserva las solicitudes, sus estados y sus reglas de negocio.
- Paquetes conserva los envíos, sus pagos y su gestión.
- Actividades solo compone una vista de lectura transversal; no modifica reservas ni paquetes.
