// Archivo: mobile/src/presentation/hooks/useRepetirBusquedaRecienteInicio.ts
import { useCallback, useLayoutEffect, useRef } from 'react';
import type { BusquedaReciente } from '../../modules/viajes';
import {
  repetirBusquedaReciente,
  type OpcionesRepetirBusquedaReciente,
} from './repetirBusquedaRecienteInicio';

/** Expone una acción estable que siempre ejecuta la búsqueda con el estado vigente. */
export function useRepetirBusquedaRecienteInicio(
  opciones: OpcionesRepetirBusquedaReciente,
) {
  const opcionesActuales = useRef(opciones);

  useLayoutEffect(() => {
    opcionesActuales.current = opciones;
  }, [opciones]);

  return useCallback((busqueda: BusquedaReciente) => {
    void repetirBusquedaReciente(busqueda, opcionesActuales.current);
  }, []);
}
