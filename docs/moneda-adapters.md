<!-- Archivo: docs/moneda-adapters.md -->
# Moneda y adaptación de importes

Ruta Compartida usa **ARS por defecto**. El adapter operativo se puede seleccionar mediante `MONEDA_CODIGO_ACTIVA`, siempre que esa moneda esté registrada en el backend.

## Diseño

- Backend: `backend/compartido/moneda.py` define el contrato `AdaptadorMoneda`, registra los adaptadores y selecciona la moneda activa.
- La publicación valida la precisión de `precio_por_asiento` en `backend/modulos/viajes/modelos.py`: el esquema acepta hasta cuatro decimales y un validador compara la cantidad real de decimales con el adapter activo. El cliente no puede forzar una precisión distinta de la que usa el servidor.
- Backend: `backend/compartido/dinero.py` mantiene las funciones de compatibilidad usadas por los módulos, delegando conversión y formato al adapter.
- Mobile: `mobile/src/core/utils/moneda.ts` mantiene un registro de presentación extensible mediante `registrarAdaptadorMoneda`. Cada adapter declara código ISO, precisión de 0 a 4 decimales y su función de formato.
- Mobile: `ConfiguracionMonedaApi` consume `GET /mobile/configuracion/moneda` mediante el cliente HTTP público (sin token), y `useConfiguracionMonedaPublicacion` valida que el backend y el adapter instalado coincidan antes de permitir publicar.
- El adapter móvil puede definir `incrementoSugerido`; ARS mantiene pasos de $500. Las monedas adicionales deben declarar su paso cuando sea necesario, además de código ISO, símbolo, nombre y precisión.
- El formulario de publicación muestra el código/nombre/símbolo recibidos del servidor, habilita teclado decimal según su precisión y rechaza importes con más decimales de los admitidos. Si la API falla o la moneda no tiene adapter compatible, no permite avanzar al paso de precio.
- Las referencias orientativas excluyen viajes de otra moneda y redondean la mediana con el incremento definido por el adapter; registros antiguos sin código se tratan como ARS.
- Mobile: los adapters conocidos se presentan mediante `formatearPrecio`/`formatearImporte` con el código ISO de la entidad. Si un build móvil no registra todavía esa moneda, `formatearPrecio` muestra número + código ISO con `moneda_decimales` (sin inventar símbolo y sin romper la pantalla).
- Las pantallas de cobro QR, tarjeta de viaje, selección de asientos, confirmación y resumen de reserva pasan también la precisión histórica al formateador. No se debe omitir `moneda_codigo` al presentar un total calculado a partir de un viaje.
- La suite móvil `mobile/__tests__/moneda.test.ts` cubre ARS, una moneda sin decimales, USD con dos decimales, códigos inválidos y ausencia de adapters.
- Los precios se calculan y persisten como unidades menores enteras. Cada viaje guarda `moneda_precio_codigo`; cada paquete guarda `moneda_sena_codigo`; las confirmaciones manuales de asiento copian `moneda_codigo` del viaje; y la cola de reintegros guarda la moneda junto al importe.
- Los registros anteriores a la incorporación del snapshot se migran como ARS, ya que esa era la moneda operativa. Las nuevas operaciones toman la moneda activa al momento de crearse.
- La API expone `moneda_codigo`, `moneda_simbolo` y `moneda_decimales` en precios/cobros. Las operaciones de Mercado Pago verifican el código histórico del paquete.
- La configuración de paquetes incluye código, símbolo y decimales para la seña. El formulario no presupone dos decimales si el servidor informa otra precisión.

## Incorporar USD en el futuro

No alcanza con cambiar el símbolo. Para pasar la operación a dólares:

1. Implementar y registrar `AdaptadorDolarEstadounidense` en backend, y su adapter de presentación en mobile.
2. Registrar el adapter y configurar `MONEDA_CODIGO_ACTIVA=USD` para las nuevas operaciones; no es suficiente con cambiar el símbolo.
3. Verificar que todas las entidades monetarias nuevas tengan snapshot ISO persistido. Viajes, paquetes, confirmaciones manuales y reintegros ya lo conservan; cualquier nueva entidad financiera debe seguir el mismo contrato.
4. Definir una cotización y una política de conversión explícitas para los importes existentes. Nunca reinterpretar los centavos históricos como dólares ni convertirlos usando una cotización implícita.
5. Confirmar que el proveedor de pagos y la cuenta comercial admitan USD; adaptar su integración y conciliación si corresponde.
6. Actualizar textos comerciales y límites de importes que hoy están expresados en pesos.

El adapter resuelve conversión, precisión y presentación. No realiza conversión cambiaria ni reemplaza la migración de datos o la integración con el proveedor.

### Registrar un adapter de presentación móvil

El adapter de presentación móvil debe declarar el mismo código ISO y precisión que el backend. El ejemplo siguiente solo registra el formato; no habilita USD en el servidor ni cambia la moneda activa.

```ts
import { registrarAdaptadorMoneda } from '../core/utils/moneda';

registrarAdaptadorMoneda({
  codigo: 'USD',
  nombre: 'Dólar estadounidense',
  simbolo: 'US$',
  decimales: 2,
  incrementoSugerido: 1,
  formatear(importe) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(importe);
  },
});
```

El registro móvil no activa la moneda del backend ni convierte saldos: solo presenta el código ISO que trae cada entidad desde la API. El backend debe tener registrado el mismo código para crear operaciones nuevas y conciliar las históricas.

## Contrato de conversión de importes

Las funciones de compatibilidad de `backend/compartido/dinero.py` aceptan el argumento opcional `codigo` para trabajar con un adaptador registrado explícitamente. Sin ese argumento usan el adaptador operativo configurado en el módulo (actualmente ARS). Esto permite convertir y presentar una fila histórica con su moneda propia cuando el esquema persistente tenga el código ISO correspondiente.

No se debe activar una moneda cuyo adapter no esté registrado y probado. `MONEDA_CODIGO_ACTIVA` solo cambia la moneda de nuevas operaciones: las filas históricas se presentan y concilian con su código persistido. El adapter no convierte saldos entre monedas ni consulta cotizaciones; toda conversión FX requiere una política y una cotización explícitas.
