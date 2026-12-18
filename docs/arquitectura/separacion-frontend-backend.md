<!-- Archivo: docs/arquitectura/separacion-frontend-backend.md -->
# Separación de responsabilidades entre aplicación móvil y backend

## Regla de propiedad

El backend es la única autoridad para las reglas de negocio y el estado persistido. La aplicación móvil iOS/Android presenta información, recoge entradas y representa los resultados que devuelve la API.

| Responsabilidad | Aplicación móvil | Backend |
|---|---|---|
| Presentación | Pantallas, navegación, formularios y estados visuales | No renderiza pantallas |
| Reglas de negocio | Validación de interacción y experiencia de usuario | Políticas, autorización y decisiones definitivas |
| Datos | Adaptadores HTTP, proveedores de identidad y almacenamiento seguro local | Persistencia SQLite/PostgreSQL, integridad y transacciones |
| Identidad | Captura de credenciales y token nativo de Apple/Google | Verificación OAuth, sesiones, permisos y perfiles |
| Viajes y reservas | Consulta y envío de solicitudes | Disponibilidad, asientos, concurrencia y confirmaciones |
| Mensajería | Presentación y conexión en tiempo real | Autorización, persistencia y distribución de mensajes |

## Dirección de dependencias

- La app móvil consume contratos HTTP/WebSocket publicados por el backend.
- La app no replica reglas sensibles de autorización, precios, asientos ni disponibilidad.
- El backend no depende de componentes, navegación ni estado visual de React Native.
- Ambos lados comparten contratos mediante DTO y pruebas de integración; no comparten lógica de dominio ejecutable.

## Ejecución local

`./iniciar_todo.sh` levanta la API, el worker y Metro/Expo Development Client. No requiere una aplicación web independiente ni Docker. La configuración común se encuentra en el `.env` de la raíz del proyecto.
