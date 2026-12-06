// Archivo: mobile/src/presentation/hooks/useGestionMisViajes.ts
// ¿Para qué sirve? Coordina la lectura y las acciones de los viajes publicados por el conductor.
// ¿Qué hace? Protege consultas, administra asientos, cancela viajes y deriva el resumen del listado.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ViajeDto } from '../../modules/viajes';
import type { ModoGestionAsientos } from '../components/SelectorAsientos';
import type { useServiciosMisViajes } from './useServiciosMisViajes';
import { useControlConsultaAsync } from './useControlConsultaAsync';

type ServiciosMisViajes = ReturnType<typeof useServiciosMisViajes>;

interface Opciones {
  servicios: ServiciosMisViajes;
  activaPantalla: boolean;
}

/** Define si un viaje sigue activo para ordenar el listado del conductor. */
function viajeActivo(viaje: ViajeDto): boolean {
  return viaje.estado === 'publicado' || viaje.estado === 'completo';
}

/** Ordena activos por próxima salida y cerrados por fecha reciente; los inválidos quedan al final. */
function ordenarViajes(viajes: ViajeDto[]): ViajeDto[] {
  return [...viajes].sort((a, b) => {
    const activoA = viajeActivo(a);
    const activoB = viajeActivo(b);
    if (activoA !== activoB) return activoA ? -1 : 1;

    const fechaA = new Date(a.fecha_salida).getTime();
    const fechaB = new Date(b.fecha_salida).getTime();
    const validaA = Number.isFinite(fechaA);
    const validaB = Number.isFinite(fechaB);
    if (validaA !== validaB) return validaA ? -1 : 1;
    if (!validaA) {
      return activoA ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id);
    }

    const ordenFecha = activoA ? fechaA - fechaB : fechaB - fechaA;
    return ordenFecha || (activoA ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id));
  });
}

/** Mantiene el estado de carga y todas las operaciones de gestión de un viaje publicado. */
export function useGestionMisViajes({ servicios, activaPantalla }: Opciones) {
  const [viajes, setViajes] = useState<ViajeDto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [hayMas, setHayMas] = useState(false);
  const cursorViajesRef = useRef<string | null>(null);
  const versionPaginacionRef = useRef(0);
  const cargandoMasRef = useRef(false);
  const [mostrarCargaInicial, setMostrarCargaInicial] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viajeCancelando, setViajeCancelando] = useState<ViajeDto | null>(null);
  const [cancelandoViaje, setCancelandoViaje] = useState(false);
  const [errorCancelacion, setErrorCancelacion] = useState<string | null>(null);
  const [viajeAsientos, setViajeAsientos] = useState<ViajeDto | null>(null);
  const [modoGestionAsientos, setModoGestionAsientos] = useState<ModoGestionAsientos>('no-disponible');
  const [asientosNoDisponiblesBorrador, setAsientosNoDisponiblesBorrador] = useState<string[]>([]);
  const [asientosOcupadosBorrador, setAsientosOcupadosBorrador] = useState<string[]>([]);
  const [guardandoAsientos, setGuardandoAsientos] = useState(false);
  const [errorAsientos, setErrorAsientos] = useState<string | null>(null);
  const {
    montadaRef,
    iniciarConsulta,
    consultaVigente,
  } = useControlConsultaAsync();
  const guardandoAsientosRef = useRef(false);
  const cancelandoViajeRef = useRef(false);
  const consultaAsientosRef = useRef(0);
  const [cargandoDetalleAsientos, setCargandoDetalleAsientos] = useState(false);
  const [errorCargaAsientos, setErrorCargaAsientos] = useState<string | null>(null);

  /** Consulta viajes y descarta respuestas que pertenecen a una lectura anterior. */
  const consultar = useCallback(async (mostrarRefresco = false) => {
    if (!montadaRef.current) return;
    const versionConsulta = iniciarConsulta();
    versionPaginacionRef.current += 1;
    cargandoMasRef.current = false;
    cursorViajesRef.current = null;
    setCargandoMas(false);
    setHayMas(false);
    if (mostrarRefresco) setRefrescando(true);

    try {
      if (servicios.obtenerMisViajesPagina) {
        const pagina = await servicios.obtenerMisViajesPagina(null, 30);
        if (!consultaVigente(versionConsulta)) return;
        setViajes(pagina.viajes);
        cursorViajesRef.current = pagina.siguienteCursor;
        setHayMas(Boolean(pagina.siguienteCursor));
      } else {
        const resultado = await servicios.obtenerMisViajes();
        if (!consultaVigente(versionConsulta)) return;
        setViajes(resultado);
      }
      setError(null);
    } catch (cause) {
      if (consultaVigente(versionConsulta)) {
        setError(cause instanceof Error ? cause.message : 'No se pudieron cargar tus viajes.');
      }
    } finally {
      if (consultaVigente(versionConsulta)) {
        setCargando(false);
        setRefrescando(false);
      }
    }
  }, [iniciarConsulta, consultaVigente, servicios]);

  /** Recupera la próxima página sin repetir ni reemplazar viajes ya visibles. */
  const cargarMas = useCallback(async () => {
    const cursor = cursorViajesRef.current;
    if (
      !cursor
      || !servicios.obtenerMisViajesPagina
      || cargandoMasRef.current
      || !montadaRef.current
    ) return;

    const version = versionPaginacionRef.current;
    cargandoMasRef.current = true;
    setCargandoMas(true);
    setError(null);
    try {
      const pagina = await servicios.obtenerMisViajesPagina(cursor, 30);
      if (
        !montadaRef.current
        || version !== versionPaginacionRef.current
        || cursor !== cursorViajesRef.current
      ) return;
      setViajes(actuales => {
        const porId = new Map(actuales.map(viaje => [viaje.id, viaje]));
        pagina.viajes.forEach(viaje => porId.set(viaje.id, viaje));
        return Array.from(porId.values());
      });
      cursorViajesRef.current = pagina.siguienteCursor;
      setHayMas(Boolean(pagina.siguienteCursor));
    } catch (cause) {
      if (montadaRef.current && version === versionPaginacionRef.current) {
        setError(cause instanceof Error ? cause.message : 'No se pudieron cargar más viajes.');
      }
    } finally {
      if (montadaRef.current && version === versionPaginacionRef.current) {
        cargandoMasRef.current = false;
        setCargandoMas(false);
      }
    }
  }, [servicios]);

  /** Fuerza una lectura fresca y conserva las tarjetas visibles mientras llega la respuesta. */
  const cargar = useCallback(() => {
    servicios.invalidarCache();
    setError(null);
    if (viajes.length === 0) setCargando(true);
    void consultar(true);
  }, [consultar, servicios, viajes.length]);

  /** Carga el mismo detalle autoritativo que utiliza el selector de reserva. */
  const cargarDetalleAsientos = useCallback(async (viaje: ViajeDto) => {
    const consulta = ++consultaAsientosRef.current;
    // El detalle abierto tiene prioridad sobre cualquier página que ya esté en vuelo.
    versionPaginacionRef.current += 1;
    cargandoMasRef.current = false;
    setCargandoMas(false);
    setCargandoDetalleAsientos(true);
    setErrorCargaAsientos(null);
    servicios.invalidarCache();

    try {
      const detalle = await servicios.obtenerViaje(viaje.id);
      if (!montadaRef.current || consulta !== consultaAsientosRef.current) return;

      const viajeActualizado = { ...viaje, ...detalle };
      setViajeAsientos(viajeActualizado);
      setViajes(actuales => actuales.map(actual =>
        actual.id === viaje.id ? viajeActualizado : actual,
      ));
      setAsientosNoDisponiblesBorrador(
        detalle.asientos_no_disponibles ?? viaje.asientos_no_disponibles ?? [],
      );
      setAsientosOcupadosBorrador(
        detalle.asientos_ocupados_conductor ?? viaje.asientos_ocupados_conductor ?? [],
      );
    } catch (cause) {
      if (montadaRef.current && consulta === consultaAsientosRef.current) {
        setErrorCargaAsientos(
          cause instanceof Error
            ? cause.message
            : 'No pudimos cargar el plano actualizado del vehículo. Revisá tu conexión e intentá de nuevo.',
        );
      }
    } finally {
      if (montadaRef.current && consulta === consultaAsientosRef.current) {
        setCargandoDetalleAsientos(false);
      }
    }
  }, [servicios]);

  /** Abre la administración y sincroniza el plano antes de permitir cambios. */
  const abrirGestionAsientos = useCallback((viaje: ViajeDto) => {
    setErrorAsientos(null);
    setErrorCargaAsientos(null);
    setModoGestionAsientos('no-disponible');
    setAsientosNoDisponiblesBorrador(viaje.asientos_no_disponibles ?? []);
    setAsientosOcupadosBorrador(viaje.asientos_ocupados_conductor ?? []);
    setViajeAsientos(viaje);
    void cargarDetalleAsientos(viaje);
  }, [cargarDetalleAsientos]);

  /** Invalida lecturas en curso y cierra la hoja de administración. */
  const cerrarGestionAsientos = useCallback(() => {
    consultaAsientosRef.current += 1;
    setCargandoDetalleAsientos(false);
    setErrorCargaAsientos(null);
    setErrorAsientos(null);
    setViajeAsientos(null);
  }, []);

  /** Reintenta la carga sin perder el viaje ni el contexto del modal. */
  const reintentarCargaAsientos = useCallback(() => {
    if (!viajeAsientos || cargandoDetalleAsientos || guardandoAsientosRef.current) return;
    void cargarDetalleAsientos(viajeAsientos);
  }, [cargarDetalleAsientos, cargandoDetalleAsientos, viajeAsientos]);

  /** Guarda las plazas administradas y sincroniza el viaje local con la respuesta del servidor. */
  const guardarGestionAsientos = useCallback(async (): Promise<boolean> => {
    if (!viajeAsientos || guardandoAsientosRef.current || cargandoDetalleAsientos
      || errorCargaAsientos || !montadaRef.current) return false;
    guardandoAsientosRef.current = true;
    setGuardandoAsientos(true);
    setErrorAsientos(null);

    try {
      const actualizado = await servicios.actualizarAsientos(viajeAsientos.id, {
        asientos_no_disponibles: asientosNoDisponiblesBorrador,
        asientos_ocupados_conductor: asientosOcupadosBorrador,
      });
      if (!montadaRef.current) return false;
      versionPaginacionRef.current += 1;
      cargandoMasRef.current = false;
      setCargandoMas(false);
      setViajes(actuales => actuales.map(viaje =>
        viaje.id === actualizado.id ? actualizado : viaje,
      ));
      cerrarGestionAsientos();
      servicios.invalidarCache();
      return true;
    } catch (cause) {
      if (montadaRef.current) {
        setErrorAsientos(
          cause instanceof Error
            ? cause.message
            : 'No pudimos actualizar los asientos. Revisá tu conexión e intentá de nuevo.',
        );
      }
      return false;
    } finally {
      guardandoAsientosRef.current = false;
      if (montadaRef.current) setGuardandoAsientos(false);
    }
  }, [
    asientosNoDisponiblesBorrador,
    asientosOcupadosBorrador,
    cargandoDetalleAsientos,
    cerrarGestionAsientos,
    errorCargaAsientos,
    servicios,
    viajeAsientos,
  ]);

  /** Solicita confirmación y prepara el mensaje de cancelación. */
  const confirmarCancelacion = useCallback((viaje: ViajeDto) => {
    setErrorCancelacion(null);
    setViajeCancelando(viaje);
  }, []);

  /** Cancela un viaje una sola vez y vuelve a consultar el listado si la operación termina. */
  const ejecutarCancelacion = useCallback(async () => {
    const viaje = viajeCancelando;
    if (!viaje || cancelandoViajeRef.current || !montadaRef.current) return;
    cancelandoViajeRef.current = true;
    setCancelandoViaje(true);
    setErrorCancelacion(null);

    try {
      await servicios.cancelarViaje(viaje.id);
      if (!montadaRef.current) return;
      setViajeCancelando(null);
      await consultar();
    } catch (cause) {
      if (montadaRef.current) {
        setErrorCancelacion(
          cause instanceof Error ? cause.message : 'No pudimos cancelar el viaje. Intentá nuevamente.',
        );
      }
    } finally {
      cancelandoViajeRef.current = false;
      if (montadaRef.current) setCancelandoViaje(false);
    }
  }, [consultar, servicios, viajeCancelando]);

  // Evita el parpadeo de la pantalla cuando la primera lectura responde desde caché.
  useEffect(() => {
    if (!cargando || viajes.length > 0) return;
    const temporizador = setTimeout(() => setMostrarCargaInicial(true), 180);
    return () => clearTimeout(temporizador);
  }, [cargando, viajes.length]);

  // Las pestañas se mantienen montadas: cada regreso invalida la caché y sincroniza los datos.
  useEffect(() => {
    if (!activaPantalla) return;
    let vigente = true;
    void Promise.resolve().then(() => {
      if (!vigente) return;
      servicios.invalidarCache();
      void consultar();
    });
    return () => { vigente = false; };
  }, [activaPantalla, consultar, servicios]);

  const { viajesOrdenados, cantidadActivos, cantidadCerrados } = useMemo(() => {
    const cantidadActivos = viajes.filter(viajeActivo).length;
    return {
      viajesOrdenados: ordenarViajes(viajes),
      cantidadActivos,
      cantidadCerrados: viajes.length - cantidadActivos,
    };
  }, [viajes]);

  return {
    viajes,
    viajesOrdenados,
    cantidadActivos,
    cantidadCerrados,
    cargando,
    refrescando,
    cargandoMas,
    hayMas,
    mostrarCargaInicial,
    error,
    setError,
    cargar,
    cargarMas,
    consultar,
    viajeCancelando,
    setViajeCancelando,
    cancelandoViaje,
    errorCancelacion,
    setErrorCancelacion,
    confirmarCancelacion,
    ejecutarCancelacion,
    viajeAsientos,
    setViajeAsientos,
    cargandoDetalleAsientos,
    errorCargaAsientos,
    cerrarGestionAsientos,
    reintentarCargaAsientos,
    modoGestionAsientos,
    setModoGestionAsientos,
    asientosNoDisponiblesBorrador,
    setAsientosNoDisponiblesBorrador,
    asientosOcupadosBorrador,
    setAsientosOcupadosBorrador,
    guardandoAsientos,
    errorAsientos,
    setErrorAsientos,
    abrirGestionAsientos,
    guardarGestionAsientos,
  };
}
