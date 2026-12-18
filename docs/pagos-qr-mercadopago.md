<!-- Archivo: docs/pagos-qr-mercadopago.md -->
# Cobros por QR dinámico con Mercado Pago

## Arquitectura y experiencia

- El conductor vincula su cuenta de Mercado Pago desde **Métodos de cobro** con OAuth.
- Ruta Compartida almacena access/refresh tokens cifrados con AES-GCM; no custodia el saldo.
- Desde Centro de operaciones, el conductor genera un QR por reserva y asiento.
- El pasajero escanea el QR desde una billetera compatible (no hace falta abrir el lector QR de Ruta).
- La app consulta estado cada 4,5 segundos mientras la hoja de cobro está abierta. El backend verifica la orden en Mercado Pago; el estado local no se marca pagado por captura ni por el webhook.
- La notificación de webhook debe validar su firma y solo dispara la conciliación; la consulta autenticada a Orders API es la fuente de verdad.
- El historial «Mis movimientos» muestra pagos propios sin crear un saldo interno de Ruta.

## Configuración del servidor

Configurá las variables en el `.env` de la raíz del proyecto:

- `MERCADOPAGO_CLIENT_ID` y `MERCADOPAGO_CLIENT_SECRET`: credenciales de la aplicación Mercado Pago.
- `MERCADOPAGO_OAUTH_REDIRECT_URI`: URI HTTPS registrada exactamente en Mercado Pago. El callback del backend es `/mobile/pagos/mercadopago/oauth/callback`.
- `MERCADOPAGO_TOKEN_ENCRYPTION_KEY`: clave aleatoria exclusiva, al menos 32 caracteres; no reutilizar JWT_SECRET.
- `MERCADOPAGO_WEBHOOK_SECRET`: secreto de firma configurado en Mercado Pago.
- `MERCADOPAGO_WEBHOOK_URL`: URL pública HTTPS del webhook raíz `/webhooks/mercadopago`.

Después de registrar la app y la URL de retorno en Mercado Pago, reiniciá la API y el worker con `./iniciar_todo.sh`. En desarrollo local la app y el backend se ejecutan sin Docker. No configures credenciales reales en Git ni en clientes móviles.

## Pruebas

La suite `backend/test_mercadopago_qr_dinamico.py` cubre payload, importes, referencia externa, estado acreditado, vendedor, moneda, importe pagado, estados y firma HMAC del webhook. Los workflows de CI ejecutan este conjunto de manera dedicada.

## Limitaciones de activación

Los QR y cobros reales requieren credenciales válidas, la cuenta del conductor conectada y las capacidades/condiciones de QR habilitadas en Mercado Pago. La compatibilidad de billeteras se valida con pruebas reales en sandbox y luego con una operación controlada de producción. No prometemos compatibilidad universal con cualquier QR de terceros.
