// Archivo: mobile/src/presentation/hooks/useDatosSeguimientoViaje.ts
/**
 * Carga el viaje, la última ubicación y sus paradas como una unidad de lectura.
 * Las respuestas antiguas se descartan y cada estado queda asociado a su viaje.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type {
  ParadaViajeDto,
  SeguimientoViajeDto,
  ViajeDto,
  ViajesApi,
} from '../../data/datasources/ViajesApi';

interface Props {
  viajeId: string;
  viajesApi: Pick<ViajesApi, 'obtenerViaje' | 'obtenerUbicacionViaje'>;
  cargarParadas: () => Promise<ParadaViajeDto[]>;
  setParadas: Dispatch<SetStateAction<ParadaViajeDto[]>>;
}

interface EstadoDatosSeguimiento {
  viajeId: string;
  viaje: ViajeDto | null;
  seguimiento: SeguimientoViajeDto | null;
  cargando: boolean;
  error: string | null;
}

function estadoInicial(viajeId: string): EstadoDatosSeguimiento {
  return {
    viajeId,
    viaje: null,
    seguimiento: null,
    cargando: true,
    error: null,
  };
}

export function useDatosSeguimientoViaje({
  viajeId,
  viajesApi,
  cargarParadas,
  setParadas,
}: Props) {
  const [estado, setEstado] = useState<EstadoDatosSeguimiento>(() => estadoInicial(viajeId));
  const versionSolicitud = useRef(0);
  const viajeIdActualRef = useRef(viajeId);

  // La identidad se actualiza antes de que puedan ejecutarse callbacks de la pantalla nueva.
  useLayoutEffect(() => {
    viajeIdActualRef.current = viajeId;
  }, [viajeId]);

  const viaje = estado.viajeId === viajeId ? estado.viaje : null;
  const seguimiento = estado.viajeId === viajeId ? estado.seguimiento : null;
  const cargando = estado.viajeId === viajeId ? estado.cargando : true;
  const error = estado.viajeId === viajeId ? estado.error : null;

  const establecerSeguimiento = useCallback<Dispatch<SetStateAction<SeguimientoViajeDto | null>>>(
    actualizacion => {
      if (viajeIdActualRef.current !== viajeId) return;
      setEstado(actual => {
        if (actual.viajeId !== viajeId) return actual;
        const siguiente = typeof actualizacion === 'function'
          ? actualizacion(actual.seguimiento)
          : actualizacion;
        return { ...actual, seguimiento: siguiente };
      });
    },
    [viajeId],
  );

  const establecerError = useCallback<Dispatch<SetStateAction<string | null>>>(
    actualizacion => {
      if (viajeIdActualRef.current !== viajeId) return;
      setEstado(actual => {
        if (actual.viajeId !== viajeId) return actual;
        const siguiente = typeof actualizacion === 'function'
          ? actualizacion(actual.error)
          : actualizacion;
        return { ...actual, error: siguiente };
      });
    },
    [viajeId],
  );

  const cargar = useCallback(async (mostrarCarga = false) => {
    const idConsulta = viajeId;
    const version = ++versionSolicitud.current;
    if (mostrarCarga) {
      setEstado(actual => actual.viajeId === idConsulta
        ? { ...actual, cargando: true }
        : estadoInicial(idConsulta));
    }

    try {
      const [resultadoViaje, resultadoSeguimiento, resultadoParadas] = await Promise.all([
        viajesApi.obtenerViaje(idConsulta)
          .then(valor => ({ ok: true as const, valor }), error => ({ ok: false as const, error })),
        viajesApi.obtenerUbicacionViaje(idConsulta)
          .then(valor => ({ ok: true as const, valor }), error => ({ ok: false as const, error })),
        cargarParadas()
          .then(valor => ({ ok: true as const, valor }), error => ({ ok: false as const, error })),
      ]);
      if (
        version !== versionSolicitud.current
        || viajeIdActualRef.current !== idConsulta
      ) return;
      if (!resultadoViaje.ok) throw resultadoViaje.error;
      if (!resultadoSeguimiento.ok) throw resultadoSeguimiento.error;

      // El mapa y los datos del viaje siguen disponibles aunque el servicio de paradas falle.
      setParadas(resultadoParadas.ok ? resultadoParadas.valor : []);
      setEstado({
        viajeId: idConsulta,
        viaje: resultadoViaje.valor,
        seguimiento: resultadoSeguimiento.valor,
        cargando: false,
        error: resultadoParadas.ok
          ? null
          : resultadoParadas.error instanceof Error
            ? resultadoParadas.error.message
            : 'No se pudieron cargar las paradas del recorrido.',
      });
    } catch (cause) {
      if (
        version !== versionSolicitud.current
        || viajeIdActualRef.current !== idConsulta
      ) return;
      setEstado(actual => {
        const base = actual.viajeId === idConsulta ? actual : estadoInicial(idConsulta);
        return {
          ...base,
          error: cause instanceof Error
            ? cause.message
            : 'No se pudo consultar el seguimiento del viaje.',
        };
      });
    } finally {
      if (
        version === versionSolicitud.current
        && viajeIdActualRef.current === idConsulta
      ) {
        setEstado(actual => actual.viajeId === idConsulta
          ? { ...actual, cargando: false }
          : actual);
      }
    }
  }, [cargarParadas, viajeId, viajesApi, setParadas]);

  // La primera lectura sincroniza datos externos y actualiza el estado al completarse.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    void cargar();
    return () => {
      versionSolicitud.current += 1;
    };
  }, [cargar]);

  return {
    viaje,
    seguimiento,
    setSeguimiento: establecerSeguimiento,
    cargando,
    error,
    setError: establecerError,
    cargar,
  };
}
