<!-- Archivo: mobile/src/modules/localidades/README.md -->
# Módulo Localidades

Conserva las últimas localidades elegidas para que la búsqueda pueda retomarse sin
volver a ingresar origen y destino.

- `domain/`: localidad y contrato de lectura/guardado.
- `application/`: casos de uso para listar y registrar.
- `data/`: adaptador al almacenamiento clave/valor del dispositivo.
- `presentation/`: hook inyectado con protección frente a respuestas fuera de orden.
- `index.ts`: API pública del módulo.

La aplicación sigue siendo un único cliente móvil; el adaptador usa el almacenamiento
local compartido y no introduce un servicio adicional.
