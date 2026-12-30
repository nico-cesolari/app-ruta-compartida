// Archivo: mobile/src/presentation/hooks/useEventosPublicacion.ts
import { useCallback, useEffect, useState } from 'react';
import type { Evento, NuevoEvento } from '../../modules/eventos';
import { useCrearEventoPublicacion } from './useCrearEventoPublicacion';

export type ExtremoEventoPublicacion = 'origen' | 'destino';

interface ServiciosEventos {
  listarEventos: (busqueda?: string) => Promise<Evento[]>;
  crearEvento: (datos: NuevoEvento) => Promise<Evento>;
}

interface Props {
  servicios: ServiciosEventos;
  onSeleccionar: (extremo: ExtremoEventoPublicacion, evento: Evento) => void;
  mostrarAviso: (titulo: string, mensaje: string, tipo?: 'advertencia' | 'error') => void;
}

/** Coordina el selector tradicional y la búsqueda independiente del campo unificado. */
export function useEventosPublicacion({ servicios, onSeleccionar, mostrarAviso }: Props) {
  const [extremoSelector, setExtremoSelector] = useState<ExtremoEventoPublicacion | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  const [extremoInline, setExtremoInline] = useState<ExtremoEventoPublicacion | null>(null);
  const [busquedaInline, setBusquedaInline] = useState('');
  const [eventosInline, setEventosInline] = useState<Evento[]>([]);
  const [cargandoInline, setCargandoInline] = useState(false);
  const [errorInline, setErrorInline] = useState<string | null>(null);
  const [revisionInline, setRevisionInline] = useState(0);

  useEffect(() => {
    if (!extremoSelector) return;
    let vigente = true;

    servicios.listarEventos(busqueda)
      .then(lista => {
        if (vigente) setEventos(lista);
      })
      .catch(() => {
        if (!vigente) return;
        setEventos([]);
        setError('No se pudieron cargar los eventos. Intentá de nuevo.');
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });

    return () => { vigente = false; };
  }, [extremoSelector, busqueda, revision, servicios]);

  /** Debounce propio: un fallo o una respuesta lenta de eventos no afecta GeoRef. */
  useEffect(() => {
    if (!extremoInline || busquedaInline.trim().length < 2) return;
    let vigente = true;
    const temporizador = setTimeout(() => {
      servicios.listarEventos(busquedaInline.trim())
        .then(lista => {
          if (vigente) setEventosInline(lista);
        })
        .catch(() => {
          if (!vigente) return;
          setEventosInline([]);
          setErrorInline('No se pudieron cargar los eventos.');
        })
        .finally(() => {
          if (vigente) setCargandoInline(false);
        });
    }, 350);

    return () => {
      vigente = false;
      clearTimeout(temporizador);
    };
  }, [extremoInline, busquedaInline, revisionInline, servicios.listarEventos]);

  const abrirSelector = useCallback((extremo: ExtremoEventoPublicacion) => {
    setError(null);
    setCargando(true);
    setExtremoSelector(extremo);
    setBusqueda('');
  }, []);

  const cerrarSelector = useCallback(() => setExtremoSelector(null), []);

  const cambiarBusqueda = useCallback((valor: string) => {
    setError(null);
    setCargando(true);
    setBusqueda(valor);
  }, []);

  const reintentar = useCallback(() => {
    setError(null);
    setCargando(true);
    setRevision(actual => actual + 1);
  }, []);

  const seleccionarEvento = useCallback((evento: Evento) => {
    if (!extremoSelector) return;
    onSeleccionar(extremoSelector, evento);
    setExtremoSelector(null);
  }, [extremoSelector, onSeleccionar]);

  const buscarInline = useCallback((extremo: ExtremoEventoPublicacion, valor: string) => {
    setExtremoInline(extremo);
    setBusquedaInline(valor);
    setEventosInline([]);
    setErrorInline(null);
    setCargandoInline(valor.trim().length >= 2);
  }, []);

  const reintentarInline = useCallback(() => {
    if (!extremoInline || busquedaInline.trim().length < 2) return;
    setEventosInline([]);
    setErrorInline(null);
    setCargandoInline(true);
    setRevisionInline(actual => actual + 1);
  }, [extremoInline, busquedaInline]);

  const seleccionarEventoInline = useCallback((extremo: ExtremoEventoPublicacion, evento: Evento) => {
    buscarInline(extremo, '');
    onSeleccionar(extremo, evento);
  }, [buscarInline, onSeleccionar]);

  const incorporarEventoCreado = useCallback((evento: Evento) => {
    setEventos(actuales => [evento, ...actuales.filter(item => item.id !== evento.id)]);
    seleccionarEvento(evento);
  }, [seleccionarEvento]);

  const creacion = useCrearEventoPublicacion({
    crearEvento: servicios.crearEvento,
    onCreado: incorporarEventoCreado,
    mostrarAviso,
  });

  return {
    extremoSelector,
    busqueda,
    eventos,
    cargando,
    error,
    eventosInline,
    cargandoInline,
    errorInline,
    crearVisible: creacion.visible,
    nombre: creacion.nombre,
    ubicacion: creacion.ubicacion,
    direccion: creacion.direccion,
    localidad: creacion.localidad,
    fecha: creacion.fecha,
    creando: creacion.creando,
    abrirSelector,
    cerrarSelector,
    cambiarBusqueda,
    reintentar,
    seleccionarEvento,
    buscarInline,
    reintentarInline,
    seleccionarEventoInline,
    abrirCrear: creacion.abrir,
    cerrarCrear: creacion.cerrar,
    setNombre: creacion.setNombre,
    setFecha: creacion.setFecha,
    seleccionarUbicacion: creacion.seleccionarUbicacion,
    crear: creacion.crear,
  };
}
