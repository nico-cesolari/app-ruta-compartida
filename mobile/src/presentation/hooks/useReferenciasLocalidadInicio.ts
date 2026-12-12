// Archivo: mobile/src/presentation/hooks/useReferenciasLocalidadInicio.ts
import { useLayoutEffect, useRef } from 'react';
import type { LocalidadArgentina } from '../../modules/localidades';
import type { ReferenciasLocalidadInicio } from './TiposLocalidadInicio';

interface Props {
  origen: LocalidadArgentina | null;
  destino: LocalidadArgentina | null;
}

export function useReferenciasLocalidadInicio({ origen, destino }: Props): ReferenciasLocalidadInicio {
  const origenSeleccionadoRef = useRef<LocalidadArgentina | null>(origen);
  const destinoSeleccionadoRef = useRef<LocalidadArgentina | null>(destino);
  const revisionOrigenRef = useRef(0);
  const origenFueUbicacionActual = useRef(false);
  const origenLimpiadoManualmente = useRef(false);

  useLayoutEffect(() => {
    origenSeleccionadoRef.current = origen;
  }, [origen]);

  useLayoutEffect(() => {
    destinoSeleccionadoRef.current = destino;
  }, [destino]);

  return {
    origenSeleccionadoRef,
    destinoSeleccionadoRef,
    revisionOrigenRef,
    origenFueUbicacionActual,
    origenLimpiadoManualmente,
  };
}
