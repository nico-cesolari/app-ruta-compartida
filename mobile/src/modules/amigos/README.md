<!-- Archivo: mobile/src/modules/amigos/README.md -->
# Módulo Amistades

Gestiona el vínculo entre personas: lista de amigos, solicitudes e invitaciones.
No administra conversaciones, mensajes, bloqueos ni notificaciones; esas operaciones
pertenecen a Mensajería y Notificaciones.

## Capas

- `domain/`: modelos de amistad y contrato del repositorio.
- `application/`: consulta de contactos, consulta y creación de invitaciones y resolución de solicitudes.
- `data/`: integración HTTP y traducción de respuestas al modelo del módulo.
- `presentation/`: pantalla de amistades y contrato de servicios que recibe desde la composición.
- `index.ts`: API pública para el navegador y la raíz de composición.

La raíz `src/di/container.ts` crea el repositorio y los casos de uso. La pantalla recibe
las operaciones por propiedades; no importa el contenedor ni conoce DTOs HTTP.

Los mensajes y las conversaciones asociadas a amigos se resuelven desde el módulo
Mensajería. La aceptación de una invitación devuelve el identificador de conversación
como dato de navegación, sin trasladar su gestión al módulo Amistades.
