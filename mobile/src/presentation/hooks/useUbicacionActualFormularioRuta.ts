// Archivo: mobile/src/presentation/hooks/useUbicacionActualFormularioRuta.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { mensajeUbicacionLegible } from '../../modules/viajes';
import type { ServiciosUbicacionActualFormularioRuta } from './useServiciosUbicacionActualFormularioRuta';
import type { LocalidadArgentina } from '../../modules/localidades';
import { sameRoute } from '../../core/utils/localidad';
import { useLocalidadesRecientes } from './useLocalidadesRecientes';

interface Props {
  servicios: ServiciosUbicacionActualFormularioRuta;
  localidadContraria: LocalidadArgentina | null;
  onSeleccionarOrigen: (localidad: LocalidadArgentina) => void;
  onError?: () => void;
}

/** Reutiliza la ubicación actual con permiso de primer plano y la geocodificación común de Viajes. */
export function useUbicacionActualFormularioRuta({
  servicios,
  localidadContraria,
  onSeleccionarOrigen,
  onError,
}: Props) {
  const { registrar } = useLocalidadesRecientes();
  const [usandoUbicacion, setUsandoUbicacion] = useState(false);
  const [errorUbicacion, setErrorUbicacion] = useState<string | null>(null);
  const [ubicacionUsuario, setUbicacionUsuario] = useState<{ latitud: number; longitud: number } | null>(null);
  const montadoRef = useRef(false);
  const usandoRef = useRef(false);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  const usarUbicacionActual = useCallback(async (): Promise<LocalidadArgentina | null> => {
    if (usandoRef.current) return null;
    usandoRef.current = true;
    if (montadoRef.current) {
      setUsandoUbicacion(true);
      setErrorUbicacion(null);
    }

    try {
      const estadoPermiso = await servicios.obtenerEstadoPermiso();
      const permiso = estadoPermiso === 'pendiente'
        ? await servicios.solicitarPermiso()
        : estadoPermiso;
      if (permiso !== 'concedido') {
        throw new Error('Necesitamos permiso para acceder a tu ubicación. Activá el permiso en Ajustes o elegí una ciudad manualmente.');
      }

      const resultado = await servicios.obtenerUbicacionActual({ forzarActualizacion: true });
      if (!montadoRef.current) return null;
      setUbicacionUsuario({ latitud: resultado.latitud, longitud: resultado.longitud });

      if (!resultado.localidad) {
        throw new Error('Obtuvimos tu ubicación, pero no pudimos identificar la localidad. Buscala por nombre.');
      }
      if (localidadContraria && sameRoute(resultado.localidad.etiqueta, localidadContraria.etiqueta)) {
        throw new Error('Elegí localidades distintas para el origen y el destino.');
      }

      void Haptics.selectionAsync().catch(() => undefined);
      void registrar(resultado.localidad).catch(() => undefined);
      onSeleccionarOrigen(resultado.localidad);
      setErrorUbicacion(null);
      return resultado.localidad;
    } catch (error) {
      if (montadoRef.current) {
        const mensaje = error instanceof Error
          ? error.message
          : mensajeUbicacionLegible(error);
        setErrorUbicacion(mensaje);
        onError?.();
      }
      return null;
    } finally {
      usandoRef.current = false;
      if (montadoRef.current) setUsandoUbicacion(false);
    }
  }, [servicios, localidadContraria, onSeleccionarOrigen, onError, registrar]);

  return {
    usandoUbicacion,
    errorUbicacion,
    setErrorUbicacion,
    ubicacionUsuario,
    usarUbicacionActual,
  };
}
