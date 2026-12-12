<!-- Archivo: docs/arquitectura/separacion-frontend-backend.md -->
# Separación de responsabilidades entre frontend y backend

## Regla de propiedad

El backend es la única autoridad para las reglas de negocio y el estado persistido. Web y mobile son clientes de la API: muestran información, recogen entradas, administran el estado de la interfaz y representan los resultados que devuelve el servidor.

| Responsabilidad | Frontend web/mobile | Backend |
| --- | --- | --- |
| Diseño, navegación, accesibilidad y animaciones | Sí | No |
| Estado efímero de formularios y pantallas | Sí | No |
| Formato de fechas, importes y etiquetas | Sí | No |
| Validación visual inmediata (por ejemplo, campo requerido) | Sí, como ayuda | También valida siempre |
| Permisos, roles y propiedad de recursos | No | Sí |
| Reglas de reservas, asientos y disponibilidad | No | Sí |
| Transiciones persistidas de viajes y paquetes | No | Sí |
| Precios, señas, pagos y confirmaciones | No | Sí |
| Notificaciones derivadas de operaciones | No | Sí |
| Persistencia, transacciones y auditoría | No | Sí |

## Comunicación

- Mobile consume la API mediante `AuthorizedApi` y adaptadores HTTP de cada módulo.
- Web consume la API mediante el proxy de Vite `/mobile -> api:8102`; no se conecta a la base de datos.
- Las credenciales, tokens y secretos de proveedores externos pertenecen al backend. El cliente nunca confirma un pago por sí mismo.
- Los errores funcionales del servidor se muestran en la interfaz; una validación del cliente nunca reemplaza la validación del servidor.

## Cambios aplicados

- El cliente HTTP del panel web se separó de `App.tsx` en `web/src/api/administracion.ts`. La interfaz ya no contiene el transporte HTTP de inicio de sesión ni las solicitudes administrativas.
- La raíz web presenta la landing pública de marketing (`web/src/pages/MarketingLanding.tsx`); el acceso administrativo está en `/admin` y conserva su autenticación.
- La cuenta regresiva lee `VITE_LAUNCH_AT` como fecha ISO 8601 con zona horaria. Si no está configurada, muestra un marcador pendiente en lugar de inventar una fecha.
- Los casos de uso mobile de creación, modificación, decisión y cancelación de reservas, punto de encuentro y solicitud de paquetes delegan la operación al repositorio HTTP. Las reglas definitivas ya están implementadas en los endpoints del backend.
- Se agregaron pruebas que verifican que los casos de uso de reservas y paquetes transmitan la operación al servidor sin imponer reglas de negocio locales.
- Los casos de uso mobile de identidad, eventos y gestión de amistades delegan autenticación, validación de datos y transiciones al backend; los formularios conservan validaciones inmediatas de UX.
- Los casos de uso de paquetes y pagos ya no normalizan identificadores ni deciden estados permitidos en el cliente; el backend controla propiedad, permisos, pagos y transiciones.
- Los DTO de viajes y cobros se alojan en `mobile/src/modules/viajes/data/dto`; los imports históricos del gateway quedan como fachadas de compatibilidad y la presentación consume contratos públicos.
- La configuración de paquetes publica el peso máximo permitido desde el backend. Mobile lo muestra y lo usa para feedback inmediato; si no pudo cargar la configuración, no inventa un límite.
- Se corrigió el peso máximo de paquetes: antes se leía de un campo de viaje inexistente y se convertía en `0 kg`, lo que podía bloquear todas las solicitudes.
- Se agregó validación autoritativa de edad (18 a 99 años) para pasajeros externos en el servicio de reservas, con pruebas automatizadas.
- El workflow de validación ahora compila también el frontend web.

## Migración pendiente

La separación no se considera terminada hasta revisar todos los módulos mobile y los endpoints correspondientes. En particular:

1. Inventariar validaciones y cálculos locales y clasificarlos como presentación, ayuda de formulario o regla de negocio.
2. Para cada regla de negocio, verificar que exista una validación equivalente y autoritativa en el backend antes de retirar su duplicación del cliente.
3. Sustituir reglas locales de catálogo, disponibilidad y estados por consultas/operaciones de API cuando el resultado afecte decisiones de negocio.
4. La edad de pasajeros externos se valida en el backend entre 18 y 99 años; la validación del formulario mobile se conserva únicamente como respuesta inmediata de UX.
5. Mantener en el cliente solamente transformaciones de presentación y estado efímero de interacción.
6. Verificar web y mobile con typecheck, lint, pruebas y pruebas de integración contra la API.

No se debe eliminar una implementación del cliente si todavía no existe una operación equivalente y probada en el backend.

## Convención obligatoria de comentarios en el código

Todo archivo de implementación debe comenzar con un encabezado que permita localizarlo y entender su responsabilidad:

```ts
// Archivo: ruta/desde/la/raíz/del/repositorio/Archivo.ts
// ¿Para qué sirve? Describe la responsabilidad del archivo.
// ¿Qué hace? Resume su comportamiento concreto.
```

- Cada método y función debe tener un comentario inmediatamente antes de su declaración que explique qué hace.
- Los constructores también deben documentarse cuando inicialicen dependencias o realicen una tarea relevante.
- Los comentarios deben ser breves, claros y mantenerse sincronizados con el comportamiento real.
- No deben describir reglas inexistentes, repetir literalmente el nombre del método ni duplicar línea por línea el código.
- Los archivos de configuración, manifiestos y recursos no ejecutables no necesitan encabezados artificiales; se documentan cuando el formato lo permite y aporta claridad.
- Al modificar un archivo existente, se debe incorporar o actualizar su encabezado y documentar los métodos tocados. La migración se extiende progresivamente al resto del código, sin introducir cambios funcionales innecesarios.


## Composición del backend

La aplicación productiva no depende de la instancia FastAPI histórica de main.py. backend/composicion_api.py es la raíz canónica que compone los routers de dominio y registra sus traductores HTTP. backend/app.py aplica /mobile, el webhook, soporte y la infraestructura del proceso; backend/main.py conserva compatibilidad y reutiliza el mismo árbol de rutas. Una prueba compara las rutas de la fachada histórica con las que se exponen bajo /mobile, para detectar divergencias durante futuras migraciones.