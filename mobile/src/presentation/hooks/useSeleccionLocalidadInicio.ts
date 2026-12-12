// Archivo: mobile/src/presentation/hooks/useSeleccionLocalidadInicio.ts
/**
 * Compone los casos de uso de localidad que necesita Inicio.
 * Cada hook interno tiene una responsabilidad: referencias, selección o GPS.
 */
import type { Dispatch, SetStateAction } from 'react';
import type { LocalidadArgentina } from '../../modules/localidades';
import type { ServiciosInicio } from './useServiciosInicio';
import type { AnimacionesLocalidadInicio, SecuenciaLocalidadInicio } from './TiposLocalidadInicio';
import { useReferenciasLocalidadInicio } from './useReferenciasLocalidadInicio';
import { usePrecargaUbicacionInicio } from './usePrecargaUbicacionInicio';
import { useSeleccionarLocalidadInicio } from './useSeleccionarLocalidadInicio';
import { useUbicacionActualInicio } from './useUbicacionActualInicio';

interface Props {
  activaPantalla: boolean;
  origenSeleccionado: LocalidadArgentina | null;
  destinoSeleccionado: LocalidadArgentina | null;
  setOrigenSeleccionado: Dispatch<SetStateAction<LocalidadArgentina | null>>;
  setDestinoSeleccionado: Dispatch<SetStateAction<LocalidadArgentina | null>>;
  setLocalidadEditando: Dispatch<SetStateAction<'origen' | 'destino' | null>>;
  setErrorUbicacion: Dispatch<SetStateAction<string | null>>;
  setUbicacionUsuario: Dispatch<SetStateAction<{ latitud: number; longitud: number } | null>>;
  setUsandoUbicacion: Dispatch<SetStateAction<boolean>>;
  setMostrarPanelPermisoUbicacion: Dispatch<SetStateAction<boolean>>;
  setSugerenciasOcultasTrasBorrar: Dispatch<SetStateAction<boolean>>;
  setOrigenConfirmadoAnimado: Dispatch<SetStateAction<boolean>>;
  setDestinoConfirmadoAnimado: Dispatch<SetStateAction<boolean>>;
  setSecuenciaOrigenActiva: Dispatch<SetStateAction<boolean>>;
  registrarLocalidad: (localidad: LocalidadArgentina) => Promise<void>;
  servicios: ServiciosInicio;
  animaciones: AnimacionesLocalidadInicio;
  secuencia: SecuenciaLocalidadInicio;
  rechazarRutaDuplicada: () => void;
  limpiarRechazoRuta: () => void;
}

export function useSeleccionLocalidadInicio({
  activaPantalla,
  origenSeleccionado,
  destinoSeleccionado,
  setOrigenSeleccionado,
  setDestinoSeleccionado,
  setLocalidadEditando,
  setErrorUbicacion,
  setUbicacionUsuario,
  setUsandoUbicacion,
  setMostrarPanelPermisoUbicacion,
  setSugerenciasOcultasTrasBorrar,
  setOrigenConfirmadoAnimado,
  setDestinoConfirmadoAnimado,
  setSecuenciaOrigenActiva,
  registrarLocalidad,
  servicios,
  animaciones,
  secuencia,
  rechazarRutaDuplicada,
  limpiarRechazoRuta,
}: Props) {
  const referencias = useReferenciasLocalidadInicio({
    origen: origenSeleccionado,
    destino: destinoSeleccionado,
  });

  usePrecargaUbicacionInicio({
    activa: activaPantalla,
    referencias,
    servicios,
    animacionOrigen: animaciones.progresoConfirmacionOrigen,
    completarRellenoOrigen: secuencia.completarRellenoOrigen,
    secuencia,
    setOrigen: setOrigenSeleccionado,
    setOrigenConfirmado: setOrigenConfirmadoAnimado,
    setUbicacion: setUbicacionUsuario,
  });

  const seleccionarLocalidad = useSeleccionarLocalidadInicio({
    origen: origenSeleccionado,
    destino: destinoSeleccionado,
    referencias,
    animaciones,
    secuencia,
    registrarLocalidad,
    rechazarRutaDuplicada,
    limpiarRechazoRuta,
    setOrigen: setOrigenSeleccionado,
    setDestino: setDestinoSeleccionado,
    setLocalidadEditando,
    setErrorUbicacion,
    setSugerenciasOcultas: setSugerenciasOcultasTrasBorrar,
    setOrigenConfirmado: setOrigenConfirmadoAnimado,
    setDestinoConfirmado: setDestinoConfirmadoAnimado,
    setSecuenciaOrigenActiva,
    setUsandoUbicacion,
  });

  const usarUbicacionActual = useUbicacionActualInicio({
    referencias,
    animaciones,
    secuencia,
    servicios,
    registrarLocalidad,
    rechazarRutaDuplicada,
    setError: setErrorUbicacion,
    setLocalidadEditando,
    setMostrarPermiso: setMostrarPanelPermisoUbicacion,
    setOrigen: setOrigenSeleccionado,
    setOrigenConfirmado: setOrigenConfirmadoAnimado,
    setSecuenciaOrigenActiva,
    setSugerenciasOcultas: setSugerenciasOcultasTrasBorrar,
    setUbicacion: setUbicacionUsuario,
    setUsandoUbicacion,
  });

  return {
    ...referencias,
    seleccionarLocalidad,
    usarUbicacionActual,
  };
}
