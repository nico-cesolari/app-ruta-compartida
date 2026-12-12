// Archivo: mobile/src/presentation/hooks/useServiciosMisViajes.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptadores de persistencia del flujo de viajes publicados por el conductor. */
export function useServiciosMisViajes() {
  return useMemo(() => ({
    obtenerMisViajes: () => container.viajesApi.obtenerMisViajes(),
    obtenerMisViajesPagina: (cursor: string | null, limite: number) => container.viajesApi.obtenerMisViajesPagina(cursor, limite),
    obtenerViaje: (viajeId: string) => container.viajesApi.obtenerViaje(viajeId),
    crearEnlaceCompartirViaje: (viajeId: string) => container.viajesApi.crearEnlaceCompartirViaje(viajeId),
    obtenerParadasViaje: (viajeId: string) => container.viajesApi.obtenerParadasViaje(viajeId),
    invalidarCache: () => container.viajesApi.invalidarCache(),
    actualizarAsientos: (
      viajeId: string,
      datos: Parameters<typeof container.viajesApi.actualizarAsientosViaje>[1],
    ) => container.viajesApi.actualizarAsientosViaje(viajeId, datos),
    cancelarViaje: (viajeId: string) => container.viajesApi.cancelarViaje(viajeId),
  }), []);
}
