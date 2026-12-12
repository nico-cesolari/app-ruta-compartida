// Archivo: mobile/src/presentation/hooks/useUbicacionActualInicio.ts
import { useCallback, type Dispatch, type SetStateAction } from 'react';
import * as Haptics from 'expo-haptics';
import type { LocalidadArgentina } from '../../modules/localidades';
import { obtenerUbicacionActual, mensajeUbicacionLegible } from '../../modules/viajes';
import type { ServiciosInicio } from './useServiciosInicio';
import type { AnimacionesLocalidadInicio, ReferenciasLocalidadInicio, SecuenciaLocalidadInicio } from './TiposLocalidadInicio';
import { sameRoute } from '../../core/utils/localidad';

interface Props {
  referencias: ReferenciasLocalidadInicio;
  animaciones: AnimacionesLocalidadInicio;
  secuencia: SecuenciaLocalidadInicio;
  servicios: ServiciosInicio;
  registrarLocalidad: (localidad: LocalidadArgentina) => Promise<void>;
  rechazarRutaDuplicada: () => void;
  setError: Dispatch<SetStateAction<string | null>>;
  setLocalidadEditando: Dispatch<SetStateAction<'origen' | 'destino' | null>>;
  setMostrarPermiso: Dispatch<SetStateAction<boolean>>;
  setOrigen: Dispatch<SetStateAction<LocalidadArgentina | null>>;
  setOrigenConfirmado: Dispatch<SetStateAction<boolean>>;
  setSecuenciaOrigenActiva: Dispatch<SetStateAction<boolean>>;
  setSugerenciasOcultas: Dispatch<SetStateAction<boolean>>;
  setUbicacion: Dispatch<SetStateAction<{ latitud: number; longitud: number } | null>>;
  setUsandoUbicacion: Dispatch<SetStateAction<boolean>>;
}

export function useUbicacionActualInicio({
  referencias,
  animaciones,
  secuencia,
  servicios,
  registrarLocalidad,
  rechazarRutaDuplicada,
  setError,
  setLocalidadEditando,
  setMostrarPermiso,
  setOrigen,
  setOrigenConfirmado,
  setSecuenciaOrigenActiva,
  setSugerenciasOcultas,
  setUbicacion,
  setUsandoUbicacion,
}: Props) {
  const { consultarPermisoUbicacion, pedirPermisoUbicacion } = servicios;
  const {
    revisionOrigenRef,
    origenFueUbicacionActual,
    origenLimpiadoManualmente,
    origenSeleccionadoRef,
    destinoSeleccionadoRef,
  } = referencias;
  const { progresoConfirmacionOrigen, progresoDestinoActivado } = animaciones;
  const { secuenciaOrigenRef, completarRellenoOrigen, limpiarTemporizadoresOrigen } = secuencia;

  return useCallback(async (
    permisoYaExplicado = false,
  ): Promise<LocalidadArgentina | null> => {
    const revision = ++revisionOrigenRef.current;
    let cargaIniciada = false;

    try {
      let permiso = await consultarPermisoUbicacion();
      if (revision !== revisionOrigenRef.current) return null;
      if (permiso === 'pendiente' && !permisoYaExplicado) {
        setMostrarPermiso(true);
        return null;
      }

      origenLimpiadoManualmente.current = false;
      setError(null);
      setUsandoUbicacion(true);
      cargaIniciada = true;

      if (permiso === 'pendiente') permiso = await pedirPermisoUbicacion();
      if (revision !== revisionOrigenRef.current) return null;
      if (permiso !== 'concedido') {
        throw new Error(
          'Necesitamos permiso para acceder a tu ubicación. Activá el permiso en Ajustes o elegí una ciudad manualmente.',
        );
      }

      const resultado = await obtenerUbicacionActual();
      if (revision !== revisionOrigenRef.current) return null;
      setUbicacion({ latitud: resultado.latitud, longitud: resultado.longitud });
      if (!resultado.localidad) {
        throw new Error(
          'Obtuvimos tu ubicación, pero no pudimos identificar la localidad. Buscala por nombre.',
        );
      }

      const destinoActual = destinoSeleccionadoRef.current;
      if (destinoActual && sameRoute(resultado.localidad.etiqueta, destinoActual.etiqueta)) {
        rechazarRutaDuplicada();
        return null;
      }

      setSugerenciasOcultas(false);
      origenFueUbicacionActual.current = true;
      origenSeleccionadoRef.current = resultado.localidad;
      setOrigen(resultado.localidad);
      completarRellenoOrigen();
      void Haptics.selectionAsync().catch(() => undefined);
      void registrarLocalidad(resultado.localidad).catch(() => undefined);
      setOrigenConfirmado(false);
      progresoConfirmacionOrigen.setValue(1);
      progresoDestinoActivado.setValue(0);
      secuenciaOrigenRef.current = false;
      setSecuenciaOrigenActiva(false);
      limpiarTemporizadoresOrigen();
      setLocalidadEditando(null);
      return resultado.localidad;
    } catch (error) {
      if (revision === revisionOrigenRef.current) {
        setError(mensajeUbicacionLegible(error));
      }
      return null;
    } finally {
      if (cargaIniciada && revision === revisionOrigenRef.current) {
        setUsandoUbicacion(false);
      }
    }
  }, [
    consultarPermisoUbicacion,
    pedirPermisoUbicacion,
    revisionOrigenRef,
    origenFueUbicacionActual,
    origenLimpiadoManualmente,
    origenSeleccionadoRef,
    destinoSeleccionadoRef,
    progresoConfirmacionOrigen,
    progresoDestinoActivado,
    secuenciaOrigenRef,
    completarRellenoOrigen,
    limpiarTemporizadoresOrigen,
    registrarLocalidad,
    rechazarRutaDuplicada,
    setError,
    setLocalidadEditando,
    setMostrarPermiso,
    setOrigen,
    setOrigenConfirmado,
    setSecuenciaOrigenActiva,
    setSugerenciasOcultas,
    setUbicacion,
    setUsandoUbicacion,
  ]);
}
