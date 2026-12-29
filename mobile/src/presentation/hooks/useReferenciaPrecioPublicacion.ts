// Archivo: mobile/src/presentation/hooks/useReferenciaPrecioPublicacion.ts
import { useEffect, useState } from 'react';
import { calcularReferenciaPrecio } from '../utils/ValidarPublicacionViaje';

interface ViajePrecioReferencia {
  precio_por_asiento: number | string;
  moneda_codigo?: string;
  asientos_totales?: number;
}

interface Props {
  origenId?: string;
  destinoId?: string;
  origen: string;
  destino: string;
  habilitada: boolean;
  monedaCodigo: string;
  capacidadPasajeros?: number | null;
  buscarViajes: (criterios: { origen: string; destino: string }) => Promise<ViajePrecioReferencia[]>;
}

/** Recomienda la mediana de viajes de la misma ruta y capacidad similar. */
export function useReferenciaPrecioPublicacion({
  origenId,
  destinoId,
  origen,
  destino,
  habilitada,
  monedaCodigo,
  capacidadPasajeros,
  buscarViajes,
}: Props) {
  const capacidad = Number.isInteger(capacidadPasajeros) && Number(capacidadPasajeros) > 0
    ? Number(capacidadPasajeros)
    : null;
  const clave = `${origenId ?? ''}:${destinoId ?? ''}:${monedaCodigo}:${capacidad ?? ''}`;
  const [estado, setEstado] = useState<{
    clave: string;
    referencia: { mediana: number; cantidad: number } | null;
  } | null>(null);

  const estadoActual = estado?.clave === clave ? estado : null;
  const referencia = estadoActual?.referencia ?? null;
  const consultando = habilitada && Boolean(capacidad) && estadoActual === null;

  useEffect(() => {
    if (!habilitada || !origen || !destino || !capacidad) return;
    let vigente = true;

    buscarViajes({ origen, destino })
      .then(viajes => {
        if (!vigente) return;
        const mismaMoneda = viajes.filter(viaje =>
          (viaje.moneda_codigo || 'ARS').trim().toUpperCase() === monedaCodigo
          && Number.isInteger(viaje.asientos_totales)
          && Number(viaje.asientos_totales) > 0,
        );
        const mismaCapacidad = mismaMoneda.filter(
          viaje => Number(viaje.asientos_totales) === capacidad,
        );
        const comparables = mismaCapacidad.length > 0
          ? mismaCapacidad
          : mismaMoneda.filter(viaje => Math.abs(Number(viaje.asientos_totales) - capacidad) <= 1);
        const nuevaReferencia = calcularReferenciaPrecio(
          comparables.map(viaje => Number(viaje.precio_por_asiento)),
        );
        setEstado({ clave, referencia: nuevaReferencia });
      })
      .catch(() => {
        if (vigente) setEstado({ clave, referencia: null });
      });

    return () => {
      vigente = false;
    };
  }, [habilitada, clave, origen, destino, buscarViajes, monedaCodigo, capacidad]);

  return { precioReferencia: referencia, consultandoPrecioReferencia: consultando };
}
