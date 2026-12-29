// Archivo: mobile/src/presentation/hooks/useServiciosUbicacionActualFormularioRuta.ts
/** Adapta permisos y ubicación del contenedor a la pantalla que solicita el punto de partida. */
import { useMemo } from 'react';
import { container } from '../../di/container';
import { obtenerUbicacionActual } from '../../modules/viajes';

export interface ServiciosUbicacionActualFormularioRuta {
  obtenerEstadoPermiso: () => Promise<string>;
  solicitarPermiso: () => Promise<string>;
  obtenerUbicacionActual: typeof obtenerUbicacionActual;
}

export function useServiciosUbicacionActualFormularioRuta(): ServiciosUbicacionActualFormularioRuta {
  return useMemo(() => ({
    obtenerEstadoPermiso: () => container.permisos.ubicacion(),
    solicitarPermiso: () => container.permisos.pedirUbicacion(),
    obtenerUbicacionActual,
  }), []);
}
