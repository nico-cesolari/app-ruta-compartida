// Archivo: mobile/src/presentation/hooks/useReferenciaPrecioPublicacion.ts
import { useEffect, useState } from 'react';
import { calcularReferenciaPrecio } from '../utils/ValidarPublicacionViaje';

interface ViajePrecioReferencia {
  precio_por_asiento: number | string;
  moneda_codigo?: string;
}

interface Props {
  origenId?: string;
  destinoId?: string;
  origen: string;
  destino: string;
  habilitada: boolean;
  monedaCodigo: string;
  incrementoPrecio: number;
  buscarViajes: (criterios: { origen: string; destino: string }) => Promise<ViajePrecioReferencia[]>;
}

/** Obtiene y memoriza la mediana de precios para la ruta seleccionada. */
export function useReferenciaPrecioPublicacion({
  origenId,
  destinoId,
  origen,
  destino,
  habilitada,
  monedaCodigo,
  incrementoPrecio,
  buscarViajes,
}: Props) {
  const clave = `${origenId ?? ''}:${destinoId ?? ''}:${monedaCodigo}:${incrementoPrecio}`;
  const [estado, setEstado] = useState<{
    clave: string;
    referencia: { mediana: number; cantidad: number } | null;
  } | null>(null);

  const estadoActual = estado?.clave === clave ? estado : null;
  const referencia = estadoActual?.referencia ?? null;
  const consultando = habilitada && estadoActual === null;

  useEffect(() => {
    if (!habilitada || !origen || !destino) return;
    let vigente = true;

    buscarViajes({ origen, destino })
      .then(viajes => {
        if (!vigente) return;
        const preciosMismaMoneda = viajes
          .filter(viaje => (viaje.moneda_codigo || 'ARS').trim().toUpperCase() === monedaCodigo)
          .map(viaje => Number(viaje.precio_por_asiento));
        const nuevaReferencia = calcularReferenciaPrecio(preciosMismaMoneda, incrementoPrecio);
        setEstado({ clave, referencia: nuevaReferencia });
      })
      .catch(() => {
        if (vigente) setEstado({ clave, referencia: null });
      });

    return () => {
      vigente = false;
    };
  }, [habilitada, clave, origen, destino, buscarViajes, monedaCodigo, incrementoPrecio]);

  return { precioReferencia: referencia, consultandoPrecioReferencia: consultando };
}
