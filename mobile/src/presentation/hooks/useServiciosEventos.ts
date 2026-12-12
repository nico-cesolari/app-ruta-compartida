// Archivo: mobile/src/presentation/hooks/useServiciosEventos.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptadores de lectura de eventos para la fachada de navegación. */
export function useServiciosEventos() {
  return useMemo(() => ({
    listar: (busqueda?: string) => container.eventos.listar.ejecutar(busqueda),
    obtenerDetalle: (eventoId: string) => container.eventos.obtenerDetalle.ejecutar(eventoId),
  }), []);
}
