// Archivo: mobile/src/presentation/hooks/useServiciosActividades.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptadores de lectura y limpieza del historial de actividad. */
export function useServiciosActividades() {
  return useMemo(() => ({
    obtener: () => container.viajesApi.obtenerActividades(),
    eliminarTodas: () => container.viajesApi.eliminarActividades(),
  }), []);
}
