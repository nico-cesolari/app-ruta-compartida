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

/** Coordina la búsqueda y selección de eventos como extremos de una ruta. */
export function useEventosPublicacion({
  servicios,
  onSeleccionar,
  mostrarAviso,
}: Props) {
  const [extremoSelector, setExtremoSelector] = useState<ExtremoEventoPublicacion | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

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

    return () => {
      vigente = false;
    };
  }, [extremoSelector, busqueda, revision, servicios]);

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
    crearVisible: creacion.visible,
    nombre: creacion.nombre,
    ubicacion: creacion.ubicacion,
    fecha: creacion.fecha,
    creando: creacion.creando,
    abrirSelector,
    cerrarSelector,
    cambiarBusqueda,
    reintentar,
    seleccionarEvento,
    abrirCrear: creacion.abrir,
    cerrarCrear: creacion.cerrar,
    setNombre: creacion.setNombre,
    setUbicacion: creacion.setUbicacion,
    setFecha: creacion.setFecha,
    crear: creacion.crear,
  };
}
