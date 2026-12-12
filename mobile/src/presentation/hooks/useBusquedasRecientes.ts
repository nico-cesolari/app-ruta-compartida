// Archivo: mobile/src/presentation/hooks/useBusquedasRecientes.ts
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BusquedaReciente } from '../../modules/viajes';
import { sameRoute } from '../../core/utils/localidad';
import { useServiciosAlmacenamiento } from './useServiciosAlmacenamiento';


function decodificarBusquedasRecientes(valor: string | null): BusquedaReciente[] {
  if (!valor) return [];
  try {
    const decodificado: unknown = JSON.parse(valor);
    if (!Array.isArray(decodificado)) return [];
    return decodificado.filter((item): item is BusquedaReciente => {
      if (!item || typeof item !== 'object') return false;
      const registro = item as Record<string, unknown>;
      const esLocalidad = (localidad: unknown) => {
        if (!localidad || typeof localidad !== 'object') return false;
        const datos = localidad as Record<string, unknown>;
        return typeof datos.id === 'string'
          && typeof datos.nombre === 'string'
          && typeof datos.etiqueta === 'string'
          && typeof datos.provincia === 'string';
      };
      const evento = registro.eventoElegido;
      const eventoValido = evento === null
        || (Boolean(evento) && typeof evento === 'object'
          && typeof (evento as Record<string, unknown>).id === 'string'
          && typeof (evento as Record<string, unknown>).nombre === 'string');
      return esLocalidad(registro.origen)
        && esLocalidad(registro.destino)
        && typeof registro.fecha === 'string'
        && typeof registro.desde === 'string'
        && typeof registro.hasta === 'string'
        && (typeof registro.fechaManual === 'boolean' || registro.fechaManual === undefined)
        && typeof registro.evento === 'string'
        && eventoValido
        && typeof registro.asientosMinimos === 'string'
        && typeof registro.precioMaximo === 'string';
    }).slice(0, 4);
  } catch {
    return [];
  }
}

export function fechaCortaFiltro(valor: string): string {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(valor)) return valor;
  const fecha = new Date(valor + 'T12:00:00');
  if (!Number.isFinite(fecha.getTime())) return valor;
  return fecha.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace(/[.]/g, '');
}

/** Resume criterios secundarios para distinguir búsquedas de una misma ruta. */
export function resumenBusquedaReciente(item: BusquedaReciente): string {
  const fecha = item.fecha
    ? fechaCortaFiltro(item.fecha)
    : item.desde && item.hasta
      ? fechaCortaFiltro(item.desde) + ' – ' + fechaCortaFiltro(item.hasta)
      : item.desde
        ? 'Desde ' + fechaCortaFiltro(item.desde)
        : '';
  const partes = [
    fecha,
    item.eventoElegido?.nombre || item.evento.trim(),
    Number(item.asientosMinimos) > 1 ? item.asientosMinimos + ' pasajeros' : '',
    item.precioMaximo.trim() ? 'Hasta $' + Number(item.precioMaximo).toLocaleString('es-AR') : '',
  ].filter(Boolean);
  return partes.length ? partes.join(' · ') : 'Sin filtros adicionales';
}

/** Persiste las últimas cuatro búsquedas completas por usuario, aislando la hidratación entre sesiones. */
export function useBusquedasRecientes(usuarioId?: string | null) {
  const { leerDatoLocal, guardarDatoLocal } = useServiciosAlmacenamiento();
  const claveAlmacenamiento = usuarioId ? `busquedas-recientes:${usuarioId}` : null;
  const [busquedasRecientes, setBusquedasRecientes] = useState<BusquedaReciente[]>([]);
  const [claveHidratada, setClaveHidratada] = useState<string | null>(null);

  useEffect(() => {
    if (!claveAlmacenamiento) return;
    let vigente = true;
    void leerDatoLocal(claveAlmacenamiento)
      .then(valor => {
        if (!vigente) return;
        setBusquedasRecientes(decodificarBusquedasRecientes(valor));
        setClaveHidratada(claveAlmacenamiento);
      })
      .catch(() => {
        if (!vigente) return;
        setBusquedasRecientes([]);
        setClaveHidratada(claveAlmacenamiento);
      });
    return () => { vigente = false; };
  }, [claveAlmacenamiento, leerDatoLocal]);

  useEffect(() => {
    if (!claveAlmacenamiento || claveHidratada !== claveAlmacenamiento) return;
    void guardarDatoLocal(claveAlmacenamiento, JSON.stringify(busquedasRecientes)).catch(() => undefined);
  }, [busquedasRecientes, claveAlmacenamiento, claveHidratada, guardarDatoLocal]);

  const registrarBusquedaReciente = useCallback((busqueda: BusquedaReciente) => {
    setBusquedasRecientes(actuales => [
      busqueda,
      ...actuales.filter(item => !(
        sameRoute(item.origen.etiqueta, busqueda.origen.etiqueta)
        && sameRoute(item.destino.etiqueta, busqueda.destino.etiqueta)
        && item.fecha === busqueda.fecha
        && item.desde === busqueda.desde
        && item.hasta === busqueda.hasta
        && item.evento.trim() === busqueda.evento.trim()
        && (item.eventoElegido?.nombre ?? '') === (busqueda.eventoElegido?.nombre ?? '')
        && item.asientosMinimos === busqueda.asientosMinimos
        && item.precioMaximo.trim() === busqueda.precioMaximo.trim()
      )),
    ].slice(0, 4));
  }, []);

  const limpiarBusquedasRecientes = useCallback(() => setBusquedasRecientes([]), []);
  const busquedasRecientesVisibles = useMemo(
    () => claveAlmacenamiento && claveHidratada === claveAlmacenamiento ? busquedasRecientes : [],
    [busquedasRecientes, claveAlmacenamiento, claveHidratada],
  );

  return { busquedasRecientesVisibles, registrarBusquedaReciente, limpiarBusquedasRecientes };
}
