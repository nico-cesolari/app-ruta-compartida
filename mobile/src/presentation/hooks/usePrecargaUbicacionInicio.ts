// Archivo: mobile/src/presentation/hooks/usePrecargaUbicacionInicio.ts
import { useEffect, type Dispatch, type SetStateAction } from 'react';
import { obtenerUbicacionActual } from '../../modules/viajes';
import type { LocalidadArgentina } from '../../modules/localidades';
import { sameRoute } from '../../core/utils/localidad';
import type { ServiciosInicio } from './useServiciosInicio';
import type { AnimacionesLocalidadInicio, ReferenciasLocalidadInicio, SecuenciaLocalidadInicio } from './TiposLocalidadInicio';

interface Props {
  activa: boolean;
  referencias: ReferenciasLocalidadInicio;
  servicios: ServiciosInicio;
  animacionOrigen: AnimatedValue;
  completarRellenoOrigen: () => void;
  secuencia: SecuenciaLocalidadInicio;
  setOrigen: Dispatch<SetStateAction<LocalidadArgentina | null>>;
  setOrigenConfirmado: Dispatch<SetStateAction<boolean>>;
  setUbicacion: Dispatch<SetStateAction<{ latitud: number; longitud: number } | null>>;
}

type AnimatedValue = AnimacionesLocalidadInicio['progresoConfirmacionOrigen'];

export function usePrecargaUbicacionInicio({
  activa,
  referencias,
  servicios,
  animacionOrigen,
  completarRellenoOrigen,
  secuencia,
  setOrigen,
  setOrigenConfirmado,
  setUbicacion,
}: Props) {
  const { consultarPermisoUbicacion } = servicios;
  const {
    origenSeleccionadoRef,
    destinoSeleccionadoRef,
    revisionOrigenRef,
    origenFueUbicacionActual,
    origenLimpiadoManualmente,
  } = referencias;

  useEffect(() => {
    if (!activa) return;
    let vigente = true;
    const revisionInicial = revisionOrigenRef.current;

    const precargar = async () => {
      try {
        if ((await consultarPermisoUbicacion()) !== 'concedido' || !vigente) return;
        const ubicacion = await obtenerUbicacionActual();
        if (!vigente) return;
        setUbicacion({ latitud: ubicacion.latitud, longitud: ubicacion.longitud });

        const localidad = ubicacion.localidad;
        if (localidad && sameRoute(localidad.etiqueta, destinoSeleccionadoRef.current?.etiqueta)) return;

        const origenActual = origenSeleccionadoRef.current;
        const puedeReemplazar = !origenActual
          || (origenFueUbicacionActual.current && !sameRoute(origenActual.etiqueta, localidad?.etiqueta));
        const sigueSinEdicion = revisionInicial === revisionOrigenRef.current
          && !origenLimpiadoManualmente.current
          && !secuencia.secuenciaOrigenRef.current;

        if (!localidad || !puedeReemplazar || !sigueSinEdicion) return;
        setOrigen(localidad);
        origenFueUbicacionActual.current = true;
        setOrigenConfirmado(false);
        animacionOrigen.setValue(1);
        completarRellenoOrigen();
      } catch {
        if (vigente) setUbicacion(null);
      }
    };

    void precargar();
    return () => { vigente = false; };
  }, [
    activa,
    consultarPermisoUbicacion,
    revisionOrigenRef,
    animacionOrigen,
    completarRellenoOrigen,
    secuencia.secuenciaOrigenRef,
    origenFueUbicacionActual,
    origenLimpiadoManualmente,
    origenSeleccionadoRef,
    destinoSeleccionadoRef,
    setOrigen,
    setOrigenConfirmado,
    setUbicacion,
  ]);
}
