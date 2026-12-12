// Archivo: mobile/src/presentation/hooks/useLimpiarLocalidadInicio.ts
import { useCallback, type Dispatch, type SetStateAction } from 'react';
import type { LocalidadArgentina } from '../../modules/localidades';
import type {
  AnimacionesLocalidadInicio,
  ReferenciasLocalidadInicio,
  SecuenciaLocalidadInicio,
} from './TiposLocalidadInicio';

interface Props {
  referencias: ReferenciasLocalidadInicio;
  animaciones: AnimacionesLocalidadInicio;
  secuencia: SecuenciaLocalidadInicio;
  setOrigen: Dispatch<SetStateAction<LocalidadArgentina | null>>;
  setDestino: Dispatch<SetStateAction<LocalidadArgentina | null>>;
  setOrigenConfirmado: Dispatch<SetStateAction<boolean>>;
  setDestinoConfirmado: Dispatch<SetStateAction<boolean>>;
  setSecuenciaOrigenActiva: Dispatch<SetStateAction<boolean>>;
  setUsandoUbicacion: Dispatch<SetStateAction<boolean>>;
}

/** Revierte un extremo sin dejar referencias, animaciones o temporizadores activos. */
export function useLimpiarLocalidadInicio({
  referencias,
  animaciones,
  secuencia,
  setOrigen,
  setDestino,
  setOrigenConfirmado,
  setDestinoConfirmado,
  setSecuenciaOrigenActiva,
  setUsandoUbicacion,
}: Props) {
  const {
    origenSeleccionadoRef,
    destinoSeleccionadoRef,
    origenFueUbicacionActual,
    origenLimpiadoManualmente,
  } = referencias;
  const {
    progresoRellenoOrigen,
    progresoRellenoDestino,
    progresoConfirmacionOrigen,
    progresoConfirmacionDestino,
    progresoDestinoActivado,
  } = animaciones;
  const { secuenciaOrigenRef, limpiarTemporizadoresOrigen } = secuencia;

  return useCallback((objetivo: 'origen' | 'destino') => {
    if (objetivo === 'origen') {
      origenLimpiadoManualmente.current = true;
      origenFueUbicacionActual.current = false;
      setUsandoUbicacion(false);
      origenSeleccionadoRef.current = null;
      setOrigen(null);
      progresoRellenoOrigen.stopAnimation();
      progresoRellenoOrigen.setValue(0);
      setOrigenConfirmado(false);
      progresoConfirmacionOrigen.setValue(0);
      limpiarTemporizadoresOrigen();
      secuenciaOrigenRef.current = false;
      setSecuenciaOrigenActiva(false);
      return;
    }

    destinoSeleccionadoRef.current = null;
    setDestino(null);
    setDestinoConfirmado(false);
    progresoConfirmacionDestino.stopAnimation();
    progresoConfirmacionDestino.setValue(0);
    progresoRellenoDestino.stopAnimation();
    progresoRellenoDestino.setValue(0);
    progresoDestinoActivado.setValue(0);
  }, [
    destinoSeleccionadoRef,
    limpiarTemporizadoresOrigen,
    origenFueUbicacionActual,
    origenLimpiadoManualmente,
    origenSeleccionadoRef,
    progresoConfirmacionDestino,
    progresoConfirmacionOrigen,
    progresoDestinoActivado,
    progresoRellenoDestino,
    progresoRellenoOrigen,
    secuenciaOrigenRef,
    setDestino,
    setDestinoConfirmado,
    setOrigen,
    setOrigenConfirmado,
    setSecuenciaOrigenActiva,
    setUsandoUbicacion,
  ]);
}
