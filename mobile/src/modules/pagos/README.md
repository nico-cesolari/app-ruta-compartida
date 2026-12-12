<!-- Archivo: mobile/src/modules/pagos/README.md -->
# Módulo Pagos

Pagos es dueño de los métodos que una persona configura para pagar o cobrar viajes.

- `domain/`: métodos de pago, contrato de repositorio y validación local de tarjetas.
- `application/`: consultar, agregar, eliminar y marcar un método como principal.
- `data/`: adaptación del contrato al endpoint autorizado del backend.
- `index.ts`: API pública del módulo.

El perfil conserva su propio repositorio para datos personales. Ambos adaptadores
pueden usar el cliente HTTP autorizado compartido; el contenedor es quien los compone.
El módulo no almacena números completos de tarjeta: solo utiliza titular, marca y
últimos cuatro dígitos, según el contrato actual de la aplicación.
