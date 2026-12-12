// Archivo: mobile/src/presentation/hooks/useSeleccionarLocalidadInicio.ts
import { useCallback, type Dispatch, type SetStateAction } from 'react';
import * as Haptics from 'expo-haptics';
import { useLimpiarLocalidadInicio } from './useLimpiarLocalidadInicio';
import type { LocalidadArgentina } from '../../modules/localidades';
import { sameRoute } from '../../core/utils/localidad';
import type {
  AnimacionesLocalidadInicio,
  ReferenciasLocalidadInicio,
  SecuenciaLocalidadInicio,
} from './TiposLocalidadInicio';

interface Props {
  origen: LocalidadArgentina | null;
  destino: LocalidadArgentina | null;
  referencias: ReferenciasLocalidadInicio;
  animaciones: AnimacionesLocalidadInicio;
  secuencia: SecuenciaLocalidadInicio;
  registrarLocalidad: (localidad: LocalidadArgentina) => Promise<void>;
  rechazarRutaDuplicada: () => void;
  limpiarRechazoRuta: () => void;
  setOrigen: Dispatch<SetStateAction<LocalidadArgentina | null>>;
  setDestino: Dispatch<SetStateAction<LocalidadArgentina | null>>;
  setLocalidadEditando: Dispatch<SetStateAction<'origen' | 'destino' | null>>;
  setErrorUbicacion: Dispatch<SetStateAction<string | null>>;
  setSugerenciasOcultas: Dispatch<SetStateAction<boolean>>;
  setOrigenConfirmado: Dispatch<SetStateAction<boolean>>;
  setDestinoConfirmado: Dispatch<SetStateAction<boolean>>;
  setSecuenciaOrigenActiva: Dispatch<SetStateAction<boolean>>;
  setUsandoUbicacion: Dispatch<SetStateAction<boolean>>;
}

export function useSeleccionarLocalidadInicio({
  origen,
  destino,
  referencias,
  animaciones,
  secuencia,
  registrarLocalidad,
  rechazarRutaDuplicada,
  limpiarRechazoRuta,
  setOrigen,
  setDestino,
  setLocalidadEditando,
  setErrorUbicacion,
  setSugerenciasOcultas,
  setOrigenConfirmado,
  setDestinoConfirmado,
  setSecuenciaOrigenActiva,
  setUsandoUbicacion,
}: Props) {
  const {
    origenSeleccionadoRef,
    destinoSeleccionadoRef,
    revisionOrigenRef,
    origenFueUbicacionActual,
    origenLimpiadoManualmente,
  } = referencias;
  const {
    progresoRellenoOrigen,
    progresoRellenoDestino,
    progresoDestinoActivado,
  } = animaciones;
  const {
    secuenciaOrigenRef,
    iniciarFlujoOrigen,
    animarConfirmacionDestino,
  } = secuencia;

  const limpiarSeleccion = useLimpiarLocalidadInicio({
    referencias,
    animaciones,
    secuencia,
    setOrigen,
    setDestino,
    setOrigenConfirmado,
    setDestinoConfirmado,
    setSecuenciaOrigenActiva,
    setUsandoUbicacion,
  });

  return useCallback((
    objetivo: 'origen' | 'destino',
    localidad: LocalidadArgentina | null,
  ) => {
    if (objetivo === 'origen') revisionOrigenRef.current += 1;
    setErrorUbicacion(null);

    if (!localidad) {
      limpiarSeleccion(objetivo);
      return;
    }

    const localidadContraria = objetivo === 'origen' ? destino : origen;
    if (localidadContraria && sameRoute(localidad.etiqueta, localidadContraria.etiqueta)) {
      rechazarRutaDuplicada();
      return;
    }

    setSugerenciasOcultas(false);
    limpiarRechazoRuta();
    void Haptics.selectionAsync().catch(() => undefined);
    void registrarLocalidad(localidad).catch(() => undefined);

    if (objetivo === 'origen') {
      origenLimpiadoManualmente.current = false;
      origenFueUbicacionActual.current = false;
      setUsandoUbicacion(false);
      origenSeleccionadoRef.current = localidad;
      setOrigen(localidad);
      progresoRellenoOrigen.stopAnimation();
      progresoRellenoOrigen.setValue(0);
      iniciarFlujoOrigen();
      return;
    }

    destinoSeleccionadoRef.current = localidad;
    setDestino(localidad);
    setLocalidadEditando(null);
    animarConfirmacionDestino();
    progresoRellenoDestino.stopAnimation();
    progresoRellenoDestino.setValue(0);
    progresoRellenoOrigen.stopAnimation();
    progresoRellenoOrigen.setValue(0);
    progresoDestinoActivado.setValue(0);
  }, [
    destino,
    iniciarFlujoOrigen,
    limpiarRechazoRuta,
    limpiarSeleccion,
    origen,
    origenFueUbicacionActual,
    origenLimpiadoManualmente,
    origenSeleccionadoRef,
    destinoSeleccionadoRef,
    progresoDestinoActivado,
    progresoRellenoDestino,
    progresoRellenoOrigen,
    registrarLocalidad,
    rechazarRutaDuplicada,
    revisionOrigenRef,
    animarConfirmacionDestino,
    setDestino,
    setErrorUbicacion,
    setLocalidadEditando,
    setOrigen,
    setSugerenciasOcultas,
    setUsandoUbicacion,
  ]);
}
