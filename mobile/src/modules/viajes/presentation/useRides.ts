// Archivo: mobile/src/modules/viajes/presentation/useRides.ts
/**
 * Coordina las consultas del catálogo, cancela trabajo obsoleto y conserva resultados útiles.
 */
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { AppError } from '../../../core/errors/AppError';
import type { FiltrosViaje } from '../domain/FiltrosViaje';
import type { Ride } from '../domain/Ride';
import {
  ESTADO_CARGA_VIAJES_INICIAL,
  reducirEstadoCargaViajes,
  type AccionCargaViajes,
} from '../application/EstadoCargaViajes';

export interface ServiciosCargaViajes {
  obtenerDisponibles: (filtros?: FiltrosViaje, signal?: AbortSignal) => Promise<Ride[]>;
  obtenerDisponiblesPagina?: (
    filtros?: FiltrosViaje,
    cursor?: string | null,
    limite?: number,
    signal?: AbortSignal,
  ) => Promise<{ viajes: Ride[]; siguienteCursor: string | null }>;
  invalidarCache: () => void;
}

interface OpcionesCargaInicial {
  cargarAlMontar?: boolean;
  invalidarCacheAlMontar?: boolean;
}

const LIMITE_PAGINA_VIAJES = 30;
const LIMITE_PAGINA_CANDIDATOS_PASAJEROS = 200;
const ESPERAS_REINTENTO_MS = [0, 500, 1200] as const;
const MENSAJE_ERROR_GENERICO = 'No se pudieron cargar los viajes. Revisá tu conexión e intentá de nuevo.';

/** Solo los fallos transitorios justifican repetir una lectura automáticamente. */
function esErrorTransitorio(error: unknown): boolean {
  return error instanceof AppError && (
    error.code === 'RED' || error.code === 'SERVIDOR'
  );
}

/** Conserva los mensajes seguros y localizados que entrega la capa HTTP. */
function obtenerMensajeError(error: unknown): string {
  return error instanceof AppError ? error.message : MENSAJE_ERROR_GENERICO;
}

/** Espera el intervalo indicado, pero termina inmediatamente cuando se cancela la consulta. */
function esperarReintento(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) return Promise.resolve(false);

  return new Promise(resolve => {
    let finalizada = false;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const finalizar = (continuar: boolean) => {
      if (finalizada) return;
      finalizada = true;
      if (temporizador !== undefined) clearTimeout(temporizador);
      signal.removeEventListener('abort', cancelar);
      resolve(continuar);
    };
    const cancelar = () => finalizar(false);
    temporizador = setTimeout(() => finalizar(true), ms);
    signal.addEventListener('abort', cancelar, { once: true });
    if (signal.aborted) cancelar();
  });
}

export function useRides(
  servicios: ServiciosCargaViajes,
  opciones: OpcionesCargaInicial = {},
) {
  const cargarAlMontar = opciones.cargarAlMontar ?? true;
  const invalidarCacheAlMontar = opciones.invalidarCacheAlMontar ?? true;
  const [estadoCarga, dispatchCarga] = useReducer(
    reducirEstadoCargaViajes,
    ESTADO_CARGA_VIAJES_INICIAL,
  );
  const viajes = estadoCarga.viajes;
  const cargando = estadoCarga.estado === 'cargando';
  const error = estadoCarga.estado === 'error' ? estadoCarga.mensaje : null;
  const filtrosActuales = useRef<FiltrosViaje>({});
  const filtrosPaginacionRef = useRef<FiltrosViaje>({});
  const datosCargados = useRef(false);
  const solicitudActivaRef = useRef(0);
  const montadoRef = useRef(true);
  const controladorRef = useRef<AbortController | null>(null);
  const controladorMasRef = useRef<AbortController | null>(null);
  const cargandoMasRef = useRef(false);
  const cursorRef = useRef<string | null>(null);
  const limitePaginaRef = useRef(LIMITE_PAGINA_VIAJES);
  const [siguienteCursor, setSiguienteCursor] = useState<string | null>(null);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [errorCargaMas, setErrorCargaMas] = useState<string | null>(null);
  const [refrescando, setRefrescando] = useState(false);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      solicitudActivaRef.current += 1;
      controladorRef.current?.abort();
      controladorMasRef.current?.abort();
      controladorRef.current = null;
      controladorMasRef.current = null;
    };
  }, []);

  const recargar = useCallback(async (filtros?: FiltrosViaje, forzar = false) => {
    if (!montadoRef.current) return;

    const solicitud = ++solicitudActivaRef.current;
    controladorRef.current?.abort();
    controladorMasRef.current?.abort();
    controladorMasRef.current = null;
    cargandoMasRef.current = false;
    setCargandoMas(false);
    setErrorCargaMas(null);
    cursorRef.current = null;
    setSiguienteCursor(null);
    const controlador = new AbortController();
    controladorRef.current = controlador;
    const { signal } = controlador;

    if (filtros) filtrosActuales.current = { ...filtros };
    const filtrosSolicitados = { ...filtrosActuales.current };
    const cantidadPasajeros = Number(filtrosSolicitados.asientos_minimos ?? 1);
    const buscarAlternativasDeVehiculos = Number.isSafeInteger(cantidadPasajeros)
      && cantidadPasajeros > 1;
    const filtrosCandidatos = { ...filtrosSolicitados };
    // Para grupos, recupera vehículos con plazas parciales y verifica la
    // capacidad del grupo en presentación, donde también se pueden combinar.
    if (buscarAlternativasDeVehiculos) delete filtrosCandidatos.asientos_minimos;
    filtrosPaginacionRef.current = filtrosCandidatos;
    limitePaginaRef.current = buscarAlternativasDeVehiculos
      ? LIMITE_PAGINA_CANDIDATOS_PASAJEROS
      : LIMITE_PAGINA_VIAJES;
    if (forzar) servicios.invalidarCache();

    if (datosCargados.current) {
      dispatchCarga({ tipo: 'actualizar' });
      setRefrescando(true);
    } else {
      dispatchCarga({ tipo: 'iniciar' });
      if (forzar) setRefrescando(true);
    }

    let resultado: AccionCargaViajes | null = null;
    let cursorSiguienteResultado: string | null = null;
    for (let intento = 0; intento < ESPERAS_REINTENTO_MS.length; intento += 1) {
      if (!montadoRef.current || solicitud !== solicitudActivaRef.current || signal.aborted) return;

      const espera = ESPERAS_REINTENTO_MS[intento];
      if (espera > 0 && !(await esperarReintento(espera, signal))) return;
      if (!montadoRef.current || solicitud !== solicitudActivaRef.current || signal.aborted) return;

      try {
        const pagina = servicios.obtenerDisponiblesPagina
          ? await servicios.obtenerDisponiblesPagina(
              filtrosPaginacionRef.current, null, limitePaginaRef.current, signal,
            )
          : {
              viajes: await servicios.obtenerDisponibles(filtrosPaginacionRef.current, signal),
              siguienteCursor: null,
            };
        if (!montadoRef.current || solicitud !== solicitudActivaRef.current || signal.aborted) return;

        const mostrarDatosDemo = process.env.EXPO_PUBLIC_SEED_MODE === '1';
        const visibles = mostrarDatosDemo
          ? pagina.viajes
          : pagina.viajes.filter(viaje => !viaje.esDemo);
        datosCargados.current = true;
        cursorSiguienteResultado = pagina.siguienteCursor ?? null;
        resultado = { tipo: 'exito', viajes: visibles };
        break;
      } catch (errorConsulta: unknown) {
        if (!montadoRef.current || solicitud !== solicitudActivaRef.current || signal.aborted) return;

        const quedanReintentos = intento < ESPERAS_REINTENTO_MS.length - 1;
        if (quedanReintentos && esErrorTransitorio(errorConsulta)) continue;

        resultado = {
          tipo: 'fallo',
          mensaje: obtenerMensajeError(errorConsulta),
        };
        break;
      }
    }

    if (!montadoRef.current || solicitud !== solicitudActivaRef.current || signal.aborted) return;
    if (!resultado) {
      resultado = { tipo: 'fallo', mensaje: MENSAJE_ERROR_GENERICO };
    }

    dispatchCarga(resultado);
    cursorRef.current = resultado.tipo === 'exito' ? cursorSiguienteResultado : null;
    setSiguienteCursor(cursorRef.current);
    setRefrescando(false);
    if (controladorRef.current === controlador) controladorRef.current = null;
  }, [servicios]);

  const cargarMas = useCallback(async (): Promise<boolean> => {
    const cursor = cursorRef.current;
    if (
      !cursor
      || !servicios.obtenerDisponiblesPagina
      || cargandoMasRef.current
      || !montadoRef.current
    ) return false;

    const solicitud = solicitudActivaRef.current;
    const controlador = new AbortController();
    controladorMasRef.current?.abort();
    controladorMasRef.current = controlador;
    cargandoMasRef.current = true;
    setCargandoMas(true);
    setErrorCargaMas(null);

    try {
      const pagina = await servicios.obtenerDisponiblesPagina(
        filtrosPaginacionRef.current,
        cursor,
        limitePaginaRef.current,
        controlador.signal,
      );
      if (
        !montadoRef.current
        || solicitud !== solicitudActivaRef.current
        || controlador.signal.aborted
      ) return false;

      const mostrarDatosDemo = process.env.EXPO_PUBLIC_SEED_MODE === '1';
      const visibles = mostrarDatosDemo
        ? pagina.viajes
        : pagina.viajes.filter(viaje => !viaje.esDemo);
      dispatchCarga({ tipo: 'agregar', viajes: visibles });
      cursorRef.current = pagina.siguienteCursor ?? null;
      setSiguienteCursor(cursorRef.current);
      return true;
    } catch (errorConsulta: unknown) {
      if (
        !montadoRef.current
        || solicitud !== solicitudActivaRef.current
        || controlador.signal.aborted
      ) return false;
      setErrorCargaMas(obtenerMensajeError(errorConsulta));
      return false;
    } finally {
      if (
        montadoRef.current
        && solicitud === solicitudActivaRef.current
        && controladorMasRef.current === controlador
      ) {
        cargandoMasRef.current = false;
        setCargandoMas(false);
        controladorMasRef.current = null;
      }
    }
  }, [servicios]);

  useEffect(() => {
    if (!cargarAlMontar) return;
    void recargar({}, invalidarCacheAlMontar);
  }, [cargarAlMontar, recargar, invalidarCacheAlMontar]);

  return {
    viajes,
    cargando,
    refrescando,
    error,
    recargar,
    cargarMas,
    cargandoMas,
    errorCargaMas,
    hayMas: siguienteCursor !== null,
  };
}
