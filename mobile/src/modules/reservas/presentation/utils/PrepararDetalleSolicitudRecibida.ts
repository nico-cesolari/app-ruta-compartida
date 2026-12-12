// Archivo: mobile/src/modules/reservas/presentation/utils/PrepararDetalleSolicitudRecibida.ts
/** Prepara datos verificables de asientos y medios de pago para el detalle visual de una reserva. */
export interface AsientoDetalleSolicitud {
  id: string;
  rol: string;
  x: number;
  y: number;
}

export interface PasajeroDetalleSolicitud {
  nombre_completo?: string | null;
  nombre?: string | null;
  apellido?: string | null;
  metodo_pago?: string | null;
}

export interface SolicitudDetalleEntrada {
  asientos_ids?: readonly string[] | null;
  metodo_pago?: string | null;
  pasajeros?: readonly PasajeroDetalleSolicitud[] | null;
}

export interface PagoDetalleSolicitud {
  pasajero: string;
  metodo: string;
}

const METODOS_PAGO: Record<string, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  mercadopago: 'Mercado Pago',
};

/** Devuelve asientos numerados solo cuando todos sus IDs existen en el plano recibido. */
function prepararAsientos(
  ids: readonly string[] | null | undefined,
  layout: readonly AsientoDetalleSolicitud[] | null | undefined,
): number[] {
  if (!ids?.length || !layout?.length) return [];

  const idsNormalizados = ids.map(id => typeof id === 'string' ? id.trim() : '');
  if (idsNormalizados.some(id => !id)
    || new Set(idsNormalizados).size !== idsNormalizados.length) return [];

  const pasajeros = layout
    .filter(asiento => asiento
      && asiento.rol === 'pasajero'
      && typeof asiento.id === 'string'
      && asiento.id.trim().length > 0
      && Number.isFinite(asiento.x)
      && Number.isFinite(asiento.y))
    .slice()
    .sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
  const idsLayout = pasajeros.map(asiento => asiento.id);
  if (new Set(idsLayout).size !== idsLayout.length) return [];

  const numerosPorId = new Map<string, number>(
    pasajeros.map((asiento, indice): [string, number] => [asiento.id, indice + 1]),
  );

  if (idsNormalizados.some(id => !numerosPorId.has(id))) return [];

  return idsNormalizados
    .map(id => numerosPorId.get(id))
    .filter((numero): numero is number => typeof numero === 'number')
    .sort((a, b) => a - b);
}

/** Conserva el pago individual de cada pasajero y usa el método general como respaldo. */
function prepararPagos(solicitud: SolicitudDetalleEntrada): PagoDetalleSolicitud[] {
  const pasajeros = solicitud.pasajeros ?? [];
  const metodoGeneral = solicitud.metodo_pago?.trim().toLowerCase();

  if (pasajeros.length) {
    return pasajeros.map((pasajero, indice) => {
      const nombre = pasajero.nombre_completo?.trim()
        || [pasajero.nombre, pasajero.apellido].filter(Boolean).join(' ').trim()
        || `Pasajero ${indice + 1}`;
      const metodo = pasajero.metodo_pago?.trim().toLowerCase() || metodoGeneral || '';
      return {
        pasajero: nombre,
        metodo: Object.prototype.hasOwnProperty.call(METODOS_PAGO, metodo)
          ? METODOS_PAGO[metodo]
          : 'No indicado',
      };
    });
  }

  return metodoGeneral
    ? [{
      pasajero: 'Reserva',
      metodo: Object.prototype.hasOwnProperty.call(METODOS_PAGO, metodoGeneral)
        ? METODOS_PAGO[metodoGeneral]
        : 'No indicado',
    }]
    : [];
}

/** Presentación derivada sin modificar datos ni aplicar reglas de negocio. */
export function prepararDetalleSolicitudRecibida(
  solicitud: SolicitudDetalleEntrada,
  layout?: readonly AsientoDetalleSolicitud[] | null,
): { asientos: number[]; pagos: PagoDetalleSolicitud[] } {
  return {
    asientos: prepararAsientos(solicitud.asientos_ids, layout),
    pagos: prepararPagos(solicitud),
  };
}
