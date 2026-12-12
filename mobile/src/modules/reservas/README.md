<!-- Archivo: mobile/src/modules/reservas/README.md -->
# Módulo Reservas

El módulo es dueño del ciclo de vida de las solicitudes de reserva: selección y validación de pasajeros, creación, modificación, cancelación, decisiones del conductor, puntos de encuentro y pasajeros guardados.

## Límites

- `domain/`: contratos y modelos propios de una solicitud de reserva.
- `application/`: casos de uso y reglas del flujo de reservas, sin React Native ni transporte HTTP.
- `data/`: endpoints HTTP de reservas y adaptación de respuestas externas a resultados de dominio.
- `index.ts`: API pública consumida por la raíz de composición y por otros módulos.
- `presentation/`: pantalla, hooks, componentes, estilos y contrato de servicios de la bandeja. La pantalla recibe sus dependencias desde `container.ts`; no accede al contenedor ni a endpoints.
- La bandeja del conductor usa GET /solicitudes/recibidas: una lectura agregada del módulo Viajes, autorizada por rol y filtrada por el conductor autenticado. El adaptador conserva el fallback anterior con concurrencia máxima de cuatro solo durante despliegues donde el endpoint aún no esté disponible.
- Los componentes visuales genéricos permanecen en `presentation/components` global hasta que tengan más de un consumidor o un módulo propietario claro.
- Los paquetes enviados pertenecen al módulo Paquetes, que también carga y administra los envíos recibidos.
- La cronología que combina reservas y envíos pertenece al módulo Actividades, no a Reservas.
- ViajesApi ya no compone ni expone operaciones de reservas; la raíz de composición instancia directamente el adaptador del módulo.

## Composición

La raíz `src/di/container.ts` crea un único adaptador HTTP y repositorio. Expone consultas necesarias y casos de uso para las operaciones de escritura; la presentación no recibe endpoints de modificación, decisión, cancelación ni punto de encuentro.

Las respuestas HTTP se convierten en modelos de dominio antes de llegar a los casos de uso y a los adaptadores de presentación.

El módulo comparte proceso y bundle con el resto de la aplicación; no introduce un servicio desplegable separado.
