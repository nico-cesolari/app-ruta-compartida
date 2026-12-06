// Archivo: mobile/src/presentation/hooks/useGestionNotificaciones.ts
// ¿Para qué sirve? Coordina carga, lectura, navegación y eliminación reversible de notificaciones.
// ¿Qué hace? Protege consultas, conserva el rollback y evita acciones masivas o navegaciones duplicadas.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { iniciarIntervaloEnPrimerPlano } from '../../core/lifecycle/iniciarIntervaloEnPrimerPlano';
import type { NotificacionDto } from '../../modules/viajes';
import type { useServiciosNotificaciones } from './useServiciosNotificaciones';
import { ordenarPorFecha } from '../utils/Notificaciones.utils';

type Servicios = ReturnType<typeof useServiciosNotificaciones>;

interface Opciones {
  servicios: Servicios;
  onAbrirConversacion: (id: string, mensajeId?: string) => void;
  onAbrirChatAmigo: (id: string, mensajeId?: string) => void;
  onAbrirReservas: (vista?: 'mias' | 'recibidas', viajeId?: string | null) => void;
  onAbrirSeguimiento: (viajeId: string) => void;
  onAbrirSolicitudesViaje: () => void;
  onAbrirPaquetes: () => void;
}

interface EliminacionPendiente {
  notificacion: NotificacionDto;
  timer: ReturnType<typeof setTimeout>;
}

const DURACION_DESHACER_MS = 4500;
const DURACION_CAMBIO_LECTURA_MS = 250;

/** Mantiene el pequeño intervalo visual entre marcar una notificación y navegar a su destino. */
function esperar(ms: number): Promise<void> {
  return new Promise(resolver => setTimeout(resolver, ms));
}

/** Clave estable para unir una vista previa reciente con páginas ya cargadas. */
function claveGrupoNotificacion(notificacion: NotificacionDto): string {
  if (notificacion.chat_tipo && notificacion.chat_conversacion_id) {
    return `chat:${notificacion.chat_tipo}:${notificacion.chat_conversacion_id}`;
  }
  return `notificacion:${notificacion.id}`;
}

/** Los IDs de la tarjeta cambian al llegar otro mensaje, pero el grupo pendiente no. */
function perteneceAEliminacionPendiente(
  notificacion: NotificacionDto,
  pendientes: Map<string, EliminacionPendiente>,
): boolean {
  const clave = claveGrupoNotificacion(notificacion);
  return Array.from(pendientes.values()).some(
    pendiente => claveGrupoNotificacion(pendiente.notificacion) === clave,
  );
}

function contarGruposPendientesNoLeidos(
  pendientes: Map<string, EliminacionPendiente>,
): number {
  return new Set(
    Array.from(pendientes.values())
      .filter(pendiente => !pendiente.notificacion.leida)
      .map(pendiente => claveGrupoNotificacion(pendiente.notificacion)),
  ).size;
}

/** Coordina los estados de notificaciones y las operaciones con rollback ante fallos. */
export function useGestionNotificaciones({
  servicios,
  onAbrirConversacion,
  onAbrirChatAmigo,
  onAbrirReservas,
  onAbrirSeguimiento,
  onAbrirSolicitudesViaje,
  onAbrirPaquetes,
}: Opciones) {
  const [notificaciones, setNotificaciones] = useState<NotificacionDto[]>([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [hayMas, setHayMas] = useState(false);
  const cursorNotificacionesRef = useRef<string | null>(null);
  const cargandoMasRef = useRef(false);
  const paginasCargadasRef = useRef(0);
  const [marcandoTodas, setMarcandoTodas] = useState(false);
  const [limpiandoTodas, setLimpiandoTodas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tarjetaAbierta, setTarjetaAbierta] = useState<string | null>(null);
  const [avisoDeshacer, setAvisoDeshacer] = useState<{ id: string } | null>(null);
  const [marcandoIds, setMarcandoIds] = useState<Set<string>>(() => new Set());

  const eliminacionesPendientes = useRef(new Map<string, EliminacionPendiente>());
  const generacionLimpiezaRef = useRef(0);
  const consultaVersionRef = useRef(0);
  const accionMasivaRef = useRef<'marcar' | 'limpiar' | null>(null);
  const aperturaEnCurso = useRef(false);
  const marcandoIndividualmente = useRef(new Set<string>());
  const montada = useRef(true);

  useEffect(() => {
    montada.current = true;
    return () => {
      montada.current = false;
      consultaVersionRef.current += 1;
      eliminacionesPendientes.current.forEach(pendiente => clearTimeout(pendiente.timer));
      eliminacionesPendientes.current.clear();
    };
  }, []);

  /** Restaura una notificación que falló al eliminarse y corrige el contador pendiente. */
  const restaurarEnLista = useCallback((notificacion: NotificacionDto) => {
    if (!montada.current) return;
    setNotificaciones(actuales => ordenarPorFecha([
      ...actuales.filter(n => n.id !== notificacion.id),
      notificacion,
    ]));
    if (!notificacion.leida) setNoLeidas(actual => actual + 1);
  }, []);

  /** Confirma la eliminación diferida cuando termina la ventana de Deshacer. */
  const confirmarEliminacion = useCallback(async (id: string) => {
    const pendiente = eliminacionesPendientes.current.get(id);
    if (!pendiente) return;

    clearTimeout(pendiente.timer);
    if (montada.current) {
      setAvisoDeshacer(actual => actual?.id === id ? null : actual);
    }

    const generacionAlIniciar = generacionLimpiezaRef.current;
    try {
      await servicios.eliminar(id);
      eliminacionesPendientes.current.delete(id);
    } catch (cause) {
      eliminacionesPendientes.current.delete(id);
      if (generacionLimpiezaRef.current !== generacionAlIniciar) return;
      if (montada.current) {
        restaurarEnLista(pendiente.notificacion);
        setError(cause instanceof Error
          ? cause.message
          : 'No se pudo eliminar la notificación. Se restauró en la lista.');
      }
    }
  }, [restaurarEnLista, servicios]);

  /** Recupera la primera página y reinicia el cursor solo cuando la lectura es válida. */
  const cargar = useCallback(async (esPullRefresh = false) => {
    const versionConsulta = ++consultaVersionRef.current;
    const cursorAnterior = cursorNotificacionesRef.current;
    cargandoMasRef.current = false;
    setCargandoMas(false);
    cursorNotificacionesRef.current = null;
    paginasCargadasRef.current = 0;
    setHayMas(false);
    if (esPullRefresh) setRefrescando(true);

    try {
      const respuesta = await servicios.obtenerTodas(null, 50);
      if (!montada.current || versionConsulta !== consultaVersionRef.current) return;

      setError(null);
      const pendientes = eliminacionesPendientes.current;
      const visibles = respuesta.notificaciones.filter(n => !perteneceAEliminacionPendiente(n, pendientes));
      const noLeidasPendientes = contarGruposPendientesNoLeidos(pendientes);
      setNotificaciones(visibles);
      setNoLeidas(Math.max(0, respuesta.no_leidas - noLeidasPendientes));
      cursorNotificacionesRef.current = respuesta.siguiente_cursor ?? null;
      setHayMas(Boolean(cursorNotificacionesRef.current));
    } catch (cause) {
      if (montada.current && versionConsulta === consultaVersionRef.current) {
        cursorNotificacionesRef.current = cursorAnterior;
        setHayMas(Boolean(cursorAnterior));
        setError(cause instanceof Error ? cause.message : 'No se pudieron cargar las notificaciones.');
      }
    } finally {
      if (montada.current && versionConsulta === consultaVersionRef.current) {
        setCargando(false);
        setRefrescando(false);
      }
    }
  }, [servicios]);

  /** Agrega una página anterior sin perder estados locales ni duplicar registros. */
  const cargarMas = useCallback(async () => {
    const cursor = cursorNotificacionesRef.current;
    if (!cursor || cargandoMasRef.current || accionMasivaRef.current || !montada.current) return;

    const versionConsulta = consultaVersionRef.current;
    cargandoMasRef.current = true;
    setCargandoMas(true);
    setError(null);
    try {
      const respuesta = await servicios.obtenerTodas(cursor, 50);
      if (!montada.current || versionConsulta !== consultaVersionRef.current) return;

      const pendientes = eliminacionesPendientes.current;
      const paginaVisible = respuesta.notificaciones.filter(
        notificacion => !perteneceAEliminacionPendiente(notificacion, pendientes),
      );
      setNotificaciones(actuales => {
        const clavesExistentes = new Set(actuales.map(claveGrupoNotificacion));
        return ordenarPorFecha([
          ...actuales,
          ...paginaVisible.filter(notificacion => !clavesExistentes.has(claveGrupoNotificacion(notificacion))),
        ]);
      });
      paginasCargadasRef.current += 1;
      const noLeidasPendientes = contarGruposPendientesNoLeidos(pendientes);
      setNoLeidas(Math.max(0, respuesta.no_leidas - noLeidasPendientes));
      cursorNotificacionesRef.current = respuesta.siguiente_cursor ?? null;
      setHayMas(Boolean(cursorNotificacionesRef.current));
    } catch (cause) {
      if (montada.current && versionConsulta === consultaVersionRef.current) {
        setError(cause instanceof Error
          ? cause.message
          : 'No se pudieron cargar las notificaciones anteriores.');
      }
    } finally {
      if (versionConsulta === consultaVersionRef.current) {
        cargandoMasRef.current = false;
        if (montada.current) setCargandoMas(false);
      }
    }
  }, [servicios]);

  const sincronizarBandeja = useCallback(async () => {
    if (
      !montada.current
      || accionMasivaRef.current
      || aperturaEnCurso.current
      || marcandoIndividualmente.current.size > 0
      || cargandoMasRef.current
    ) return;

    // Cuando solo está visible la primera página, reutiliza la carga normal.
    if (paginasCargadasRef.current === 0) {
      await cargar();
      return;
    }

    const versionConsulta = ++consultaVersionRef.current;
    const cursorConservado = cursorNotificacionesRef.current;
    try {
      const respuesta = await servicios.obtenerTodas(null, 50);
      if (!montada.current || versionConsulta !== consultaVersionRef.current) return;
      const pendientes = eliminacionesPendientes.current;
      const paginaVisible = respuesta.notificaciones.filter(
        notificacion => !perteneceAEliminacionPendiente(notificacion, pendientes),
      );
      setNotificaciones(actuales => {
        const porGrupo = new Map<string, NotificacionDto>();
        for (const notificacion of actuales) {
          porGrupo.set(claveGrupoNotificacion(notificacion), notificacion);
        }
        for (const notificacion of paginaVisible) {
          porGrupo.set(claveGrupoNotificacion(notificacion), notificacion);
        }
        return ordenarPorFecha([...porGrupo.values()]);
      });
      const noLeidasPendientes = contarGruposPendientesNoLeidos(pendientes);
      setNoLeidas(Math.max(0, respuesta.no_leidas - noLeidasPendientes));
      // Si ya había páginas cargadas, conserva su cursor; de lo contrario
      // adopta el cursor nuevo por si la bandeja creció desde la última visita.
      const cursorActual = cursorConservado ?? respuesta.siguiente_cursor ?? null;
      cursorNotificacionesRef.current = cursorActual;
      setHayMas(Boolean(cursorActual));
    } catch {
      // La sincronización silenciosa conserva el último estado confirmado.
    }
  }, [cargar, servicios]);

  useEffect(() => iniciarIntervaloEnPrimerPlano(sincronizarBandeja, 30000), [sincronizarBandeja]);

  /** Marca todas las notificaciones como leídas e invalida consultas anteriores. */
  const marcarTodas = useCallback(async () => {
    if (accionMasivaRef.current || marcandoTodas || limpiandoTodas || cargandoMasRef.current
      || noLeidas === 0 || marcandoIndividualmente.current.size > 0) return;
    accionMasivaRef.current = 'marcar';
    consultaVersionRef.current += 1;
    setRefrescando(false);
    setMarcandoTodas(true);
    setError(null);

    try {
      await servicios.marcarTodasLeidas();
      if (!montada.current) return;
      setNotificaciones(actuales => actuales.map(n => ({ ...n, leida: 1, cantidad_no_leidas: 0 })));
      eliminacionesPendientes.current.forEach((pendiente, id) => {
        eliminacionesPendientes.current.set(id, {
          ...pendiente,
          notificacion: { ...pendiente.notificacion, leida: 1, cantidad_no_leidas: 0 },
        });
      });
      setNoLeidas(0);
    } catch (cause) {
      if (montada.current) {
        setError(cause instanceof Error ? cause.message : 'No se pudieron marcar como leídas.');
      }
    } finally {
      accionMasivaRef.current = null;
      if (montada.current) setMarcandoTodas(false);
    }
  }, [limpiandoTodas, marcandoTodas, noLeidas, servicios]);

  /** Marca una notificación individual sin abrir su destino. */
  const marcarComoLeida = useCallback(async (notificacion: NotificacionDto) => {
    const id = notificacion.id;
    if (notificacion.leida || accionMasivaRef.current || aperturaEnCurso.current
      || marcandoIndividualmente.current.has(id)) return;

    marcandoIndividualmente.current.add(id);
    setMarcandoIds(new Set(marcandoIndividualmente.current));
    setError(null);
    try {
      await servicios.marcarLeida(id);
      if (!montada.current) return;
      setNotificaciones(actuales => actuales.map(n => n.id === id
        ? { ...n, leida: 1, cantidad_no_leidas: 0 }
        : n));
      setNoLeidas(actual => Math.max(0, actual - 1));
    } catch (cause) {
      if (montada.current) {
        setError(cause instanceof Error ? cause.message : 'No se pudo marcar la notificación como leída.');
      }
    } finally {
      marcandoIndividualmente.current.delete(id);
      if (montada.current) setMarcandoIds(new Set(marcandoIndividualmente.current));
    }
  }, [servicios]);

  /** Limpia todo el historial optimistamente y restaura la lista si el servidor falla. */
  const limpiarTodas = useCallback(async () => {
    if (accionMasivaRef.current || limpiandoTodas || marcandoTodas || cargandoMasRef.current
      || marcandoIndividualmente.current.size > 0
      || (notificaciones.length === 0 && eliminacionesPendientes.current.size === 0)) return;

    accionMasivaRef.current = 'limpiar';
    consultaVersionRef.current += 1;
    setRefrescando(false);
    setLimpiandoTodas(true);
    setError(null);

    const pendientesAntes = Array.from(eliminacionesPendientes.current.values())
      .map(pendiente => pendiente.notificacion);
    const visiblesAntes = notificaciones;
    const noLeidasAntes = noLeidas;
    generacionLimpiezaRef.current += 1;
    eliminacionesPendientes.current.forEach(pendiente => clearTimeout(pendiente.timer));
    eliminacionesPendientes.current.clear();

    setNotificaciones([]);
    setNoLeidas(0);
    cursorNotificacionesRef.current = null;
    paginasCargadasRef.current = 0;
    setHayMas(false);
    setTarjetaAbierta(null);
    setAvisoDeshacer(null);

    try {
      await servicios.limpiarTodas();
      if (montada.current) servicios.invalidarCache();
    } catch (cause) {
      if (montada.current) {
        const restauradas = ordenarPorFecha([
          ...visiblesAntes,
          ...pendientesAntes.filter(pendiente =>
            !visiblesAntes.some(visible => visible.id === pendiente.id),
          ),
        ]);
            setNotificaciones(restauradas);
        setNoLeidas(Math.max(
          noLeidasAntes,
          restauradas.filter(notificacion => !notificacion.leida).length,
        ));
        setError(cause instanceof Error
          ? cause.message
          : 'No se pudieron limpiar las notificaciones. Se restauró la lista.');
      }
    } finally {
      accionMasivaRef.current = null;
      if (montada.current) setLimpiandoTodas(false);
    }
  }, [limpiandoTodas, marcandoTodas, noLeidas, notificaciones, servicios]);

  /** Abre el destino correcto y evita dos navegaciones simultáneas. */
  const abrir = useCallback(async (notificacion: NotificacionDto) => {
    if (aperturaEnCurso.current || marcandoIndividualmente.current.has(notificacion.id)) return;
    aperturaEnCurso.current = true;
    setTarjetaAbierta(null);
    setError(null);

    try {
      if (!notificacion.leida) {
        await servicios.marcarLeida(notificacion.id);
        if (!montada.current) return;
        setNotificaciones(actuales => actuales.map(n => n.id === notificacion.id
          ? { ...n, leida: 1, cantidad_no_leidas: 0 }
          : n));
        setNoLeidas(actual => Math.max(0, actual - 1));
        await esperar(DURACION_CAMBIO_LECTURA_MS);
        if (!montada.current) return;
      }

      if (
        notificacion.chat_tipo === 'viaje'
        && notificacion.chat_conversacion_id
      ) {
        if (!montada.current) return;
        onAbrirConversacion(
          notificacion.chat_conversacion_id,
          notificacion.referencia_id,
        );
      } else if (
        notificacion.chat_tipo === 'amigo'
        && notificacion.chat_conversacion_id
      ) {
        if (!montada.current) return;
        onAbrirChatAmigo(
          notificacion.chat_conversacion_id,
          notificacion.referencia_id,
        );
      } else if (notificacion.referencia_tipo === 'mensaje') {
        const conversacion = await servicios.obtenerConversacionViaje(notificacion.referencia_id);
        if (montada.current) onAbrirConversacion(conversacion, notificacion.referencia_id);
      } else if (notificacion.referencia_tipo === 'amigo_mensaje') {
        const conversacion = await servicios.obtenerConversacionAmigo(notificacion.referencia_id);
        if (montada.current) onAbrirChatAmigo(conversacion, notificacion.referencia_id);
      } else if (notificacion.referencia_tipo === 'solicitud') {
        const vista = ['nueva_solicitud', 'reserva_cancelada'].includes(notificacion.tipo)
          ? 'recibidas'
          : 'mias';
        let viajeId: string | null = null;
        try {
          const contexto = await servicios.obtenerContextoSolicitud(notificacion.referencia_id);
          viajeId = contexto.viaje_id;
        } catch {
          // Si la solicitud ya no está disponible, la bandeja general sigue siendo útil.
        }
        if (!montada.current) return;
        onAbrirReservas(vista, viajeId);
      } else if (notificacion.referencia_tipo === 'solicitud_viaje') {
        if (!montada.current) return;
        onAbrirSolicitudesViaje();
      } else if (notificacion.referencia_tipo === 'paquete') {
        if (!montada.current) return;
        onAbrirPaquetes();
      } else if (notificacion.referencia_tipo === 'viaje_seguimiento') {
        if (!montada.current) return;
        onAbrirSeguimiento(notificacion.referencia_id);
      }
    } catch (cause) {
      if (montada.current) {
        setError(cause instanceof Error ? cause.message : 'No se pudo abrir la notificación.');
      }
    } finally {
      aperturaEnCurso.current = false;
    }
  }, [
    onAbrirChatAmigo,
    onAbrirConversacion,
    onAbrirReservas,
    onAbrirSeguimiento,
    onAbrirSolicitudesViaje,
    onAbrirPaquetes,
    servicios,
  ]);

  /** Quita una tarjeta de forma inmediata y ofrece un margen para deshacer la acción. */
  const eliminarConDeshacer = useCallback((notificacion: NotificacionDto) => {
    if (eliminacionesPendientes.current.has(notificacion.id)) return;
    setTarjetaAbierta(null);
    setError(null);
    setNotificaciones(actuales => actuales.filter(n => n.id !== notificacion.id));
    if (!notificacion.leida) setNoLeidas(actual => Math.max(0, actual - 1));

    const timer = setTimeout(() => {
      void confirmarEliminacion(notificacion.id);
    }, DURACION_DESHACER_MS);
    eliminacionesPendientes.current.set(notificacion.id, { notificacion, timer });
    setAvisoDeshacer({ id: notificacion.id });
  }, [confirmarEliminacion]);

  /** Cancela una eliminación pendiente y restaura la tarjeta en su posición temporal. */
  const deshacerEliminacion = useCallback(() => {
    if (!avisoDeshacer) return;
    const pendiente = eliminacionesPendientes.current.get(avisoDeshacer.id);
    if (!pendiente) {
      setAvisoDeshacer(null);
      return;
    }
    clearTimeout(pendiente.timer);
    eliminacionesPendientes.current.delete(avisoDeshacer.id);
    restaurarEnLista(pendiente.notificacion);
    setAvisoDeshacer(null);
  }, [avisoDeshacer, restaurarEnLista]);

  const nuevas = useMemo(
    () => notificaciones.filter(notificacion => !notificacion.leida),
    [notificaciones],
  );
  const anteriores = useMemo(
    () => notificaciones.filter(notificacion => Boolean(notificacion.leida)),
    [notificaciones],
  );

  return {
    notificaciones,
    nuevas,
    anteriores,
    noLeidas,
    cargando,
    refrescando,
    cargandoMas,
    hayMas,
    cargarMas,
    marcandoTodas,
    marcandoIds,
    marcarComoLeida,
    limpiandoTodas,
    error,
    tarjetaAbierta,
    setTarjetaAbierta,
    avisoDeshacer,
    cargar,
    marcarTodas,
    limpiarTodas,
    abrir,
    eliminarConDeshacer,
    deshacerEliminacion,
  };
}
