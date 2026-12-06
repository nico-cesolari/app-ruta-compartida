// Archivo: mobile/src/modules/viajes/application/PrepararEstadoCobro.ts
// ¿Para qué sirve? Prepara los datos que la interfaz necesita para mostrar el cobro por pasajero.
// ¿Qué hace? Construye identificadores visuales por asiento y combina confirmaciones del servidor con estados temporales de la pantalla.

/**
 * Reglas puras para identificar y presentar el estado de cobro de cada asiento.
 * No conoce DTOs HTTP ni depende de componentes de interfaz.
 */
export interface SolicitudCobroInput {
  id: string;
  cantidad_asientos: number;
  pasajero_nombre?: string | null;
}

export interface PasajeroCobro {
  id: string;
  nombre: string;
}

export type EstadoPagoPasajero = 'pendiente' | 'pagando' | 'pagado' | 'reintegrado';

/**
 * Expande una solicitud en una identidad estable por asiento.
 * El primer asiento conserva el ID de solicitud por compatibilidad con los datos existentes.
 */
export function construirPasajerosCobro(
  solicitudes: readonly SolicitudCobroInput[],
): PasajeroCobro[] {
  return solicitudes.flatMap(solicitud => {
    const cantidad = Number(solicitud.cantidad_asientos);
    const totalAsientos = Number.isFinite(cantidad)
      ? Math.max(1, Math.floor(cantidad))
      : 1;
    const nombreBase = solicitud.pasajero_nombre?.trim() || 'Pasajero';

    return Array.from({ length: totalAsientos }, (_, indice) => ({
      id: indice === 0
        ? solicitud.id
        : solicitud.id + ':asiento:' + (indice + 1),
      nombre: indice === 0
        ? nombreBase
        : 'Acompañante ' + (indice + 1) + ' de ' + nombreBase,
    }));
  });
}

/**
 * El backend es la fuente de verdad para "pagado".
 * El estado "pagando" se conserva solo durante la sesión actual, mientras se comparte
 * el enlace; nunca se permite que un valor local restaure un pago confirmado.
 */
export function prepararEstadosPago(
  pasajeros: readonly PasajeroCobro[],
  confirmadosServidor: Readonly<Record<string, 'pagado' | 'reintegrado' | undefined>>,
  estadosTemporales: Readonly<Record<string, EstadoPagoPasajero | undefined>>,
): Record<string, EstadoPagoPasajero> {
  return Object.fromEntries(pasajeros.map(pasajero => [
    pasajero.id,
    confirmadosServidor[pasajero.id] === 'pagado'
      ? 'pagado'
      : confirmadosServidor[pasajero.id] === 'reintegrado'
        ? 'reintegrado'
        : estadosTemporales[pasajero.id] === 'pagando'
          ? 'pagando'
          : 'pendiente',
  ]));
}
