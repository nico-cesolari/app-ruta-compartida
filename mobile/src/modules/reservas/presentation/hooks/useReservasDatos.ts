// Archivo: mobile/src/modules/reservas/presentation/hooks/useReservasDatos.ts
import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { cargarDatosReservas, type ServiciosCargaReservas } from '../../application/CargarDatosReservas';
import { useControlConsultaAsync } from '../../../../presentation/hooks/useControlConsultaAsync';

/** Descarta valores nulos o inválidos antes de exponer colecciones a la UI. */
function filtrarEntidades<T extends object>(registros: readonly (T | null | undefined)[]): T[] {
  return registros.filter(
    (registro): registro is T => registro !== null && registro !== undefined && typeof registro === 'object',
  );
}

/**
 * Mantiene el estado remoto de la bandeja de reservas fuera de la pantalla.
 * La UI recibe datos y acciones; la coordinación de consultas vive acá.
 */
export function useReservasDatos<TRol extends string, TViaje extends { id: string; origen: string; destino: string }, TSolicitud extends { viaje_id: string }, TDetalle>(
  servicios: ServiciosCargaReservas<TRol, TViaje, TSolicitud, TDetalle>,
) {
  const [misSolicitudes, setMisSolicitudes] = useState<TSolicitud[]>([]);
  const [solicitudesRecibidas, setSolicitudesRecibidas] = useState<(TSolicitud & { viajeResumen: string })[]>([]);
  const actualizarMisSolicitudes = useCallback<Dispatch<SetStateAction<TSolicitud[]>>>(
    actualizacion => {
      setMisSolicitudes(actuales => filtrarEntidades(
        typeof actualizacion === 'function' ? actualizacion(actuales) : actualizacion,
      ));
    },
    [],
  );
  const actualizarSolicitudesRecibidas = useCallback<Dispatch<SetStateAction<(TSolicitud & { viajeResumen: string })[]>>>(
    actualizacion => {
      setSolicitudesRecibidas(actuales => filtrarEntidades(
        typeof actualizacion === 'function' ? actualizacion(actuales) : actualizacion,
      ));
    },
    [],
  );
  const [viajesPropios, setViajesPropios] = useState<TViaje[]>([]);
  const [detallesViajes, setDetallesViajes] = useState<Record<string, TDetalle>>({});
  const [roles, setRoles] = useState<TRol[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const datosCargadosRef = useRef(false);
  const [datosInicialesCargados, setDatosInicialesCargados] = useState(false);
  const refrescosActivosRef = useRef(0);
  const {
    montadaRef,
    iniciarConsulta,
    consultaVigente,
  } = useControlConsultaAsync();

  const consultar = useCallback(async () => {
    const versionConsulta = iniciarConsulta();
    try {
      const datos = await cargarDatosReservas(servicios);
      if (!consultaVigente(versionConsulta)) return;
      datosCargadosRef.current = true;
      setDatosInicialesCargados(true);
      setError(null);
      setRoles(datos.roles);
      setViajesPropios(datos.viajesPropios);
      setMisSolicitudes(datos.solicitudesPropias);
      setDetallesViajes(datos.detallesViajes);
      setSolicitudesRecibidas(datos.solicitudesRecibidas);
    } catch (e) {
      if (consultaVigente(versionConsulta)) {
        setError(e instanceof Error ? e.message : 'No se pudieron cargar las reservas.');
      }
    } finally {
      if (consultaVigente(versionConsulta)) setCargando(false);
    }
  }, [iniciarConsulta, consultaVigente, servicios]);

  const cargar = useCallback(async (mostrarIndicador = false) => {
    if (!datosCargadosRef.current) setCargando(true);
    if (mostrarIndicador) {
      refrescosActivosRef.current += 1;
      setRefrescando(true);
    }
    setError(null);
    try {
      await consultar();
    } finally {
      if (montadaRef.current && mostrarIndicador) {
        refrescosActivosRef.current = Math.max(0, refrescosActivosRef.current - 1);
        setRefrescando(refrescosActivosRef.current > 0);
      }
    }
  }, [consultar]);

  return {
    misSolicitudes, setMisSolicitudes: actualizarMisSolicitudes,
    solicitudesRecibidas, setSolicitudesRecibidas: actualizarSolicitudesRecibidas,
    viajesPropios, setViajesPropios,
    detallesViajes, setDetallesViajes,
    roles, setRoles,
    cargando, refrescando, error, setError,
    datosCargadosRef, datosInicialesCargados, consultar, cargar,
  };
}
