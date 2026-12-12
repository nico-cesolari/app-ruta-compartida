// Archivo: mobile/src/modules/actividades/application/FiltrarActividades.ts
import { coincideTextoBusqueda, normalizarTextoBusqueda } from '../../../core/utils/texto';
import type {
  ActividadCronologica,
  DetalleViajeActividad,
  FiltroActividad,
  PaqueteActividad,
  SolicitudActividad,
} from './TiposActividad';

/** Normaliza texto libre para comparar sin acentos ni diferencias de mayúsculas. */
export function normalizarTextoActividad(valor: string): string {
  return normalizarTextoBusqueda(valor);
}

/** Compara texto ignorando acentos, mayúsculas y espacios periféricos. */
export function coincideBusquedaActividad(texto: string, busqueda: string): boolean {
  return coincideTextoBusqueda(texto, busqueda);
}

export function actividadEstaCancelada<
  TSolicitud extends SolicitudActividad,
  TPaquete extends PaqueteActividad,
>(actividad: ActividadCronologica<TSolicitud, TPaquete>): boolean {
  return actividad.tipo === 'reserva'
    ? actividad.solicitud.estado === 'cancelada' || actividad.solicitud.estado === 'rechazada'
    : actividad.paquete.estado === 'cancelado';
}

export function actividadEstaPasada<
  TSolicitud extends SolicitudActividad,
  TPaquete extends PaqueteActividad,
>(actividad: ActividadCronologica<TSolicitud, TPaquete>, ahora: number): boolean {
  if (actividad.tipo === 'envio') return actividad.paquete.estado === 'entregado';
  if (!actividad.solicitud.fecha_salida) return false;
  const salida = new Date(actividad.solicitud.fecha_salida).getTime();
  return Number.isFinite(salida) && salida < ahora;
}

function textoActividad<
  TSolicitud extends SolicitudActividad,
  TPaquete extends PaqueteActividad,
>(
  actividad: ActividadCronologica<TSolicitud, TPaquete>,
  detalles: Record<string, DetalleViajeActividad>,
): string {
  if (actividad.tipo === 'envio') {
    return [
      actividad.paquete.viajeResumen,
      actividad.paquete.descripcion,
      actividad.paquete.destinatario,
      actividad.paquete.tamano,
      actividad.paquete.estado,
    ].filter(Boolean).join(' ');
  }
  const detalle = detalles[actividad.solicitud.viaje_id];
  return [
    actividad.solicitud.origen,
    actividad.solicitud.destino,
    actividad.solicitud.conductor_nombre,
    actividad.solicitud.pasajero_nombre,
    detalle?.origen,
    detalle?.destino,
    detalle?.conductor_nombre,
  ].filter(Boolean).join(' ');
}

/** Filtra la cronología por texto y categoría sin mutar la colección original. */
export function filtrarActividades<
  TSolicitud extends SolicitudActividad,
  TPaquete extends PaqueteActividad,
>(
  actividades: readonly ActividadCronologica<TSolicitud, TPaquete>[],
  opciones: {
    busqueda: string;
    filtro: FiltroActividad;
    detallesViajes?: Record<string, DetalleViajeActividad>;
    ahora: number;
  },
): ActividadCronologica<TSolicitud, TPaquete>[] {
  const termino = normalizarTextoActividad(opciones.busqueda);
  const detalles = opciones.detallesViajes ?? {};
  return actividades.filter(actividad => {
    if (!coincideBusquedaActividad(textoActividad(actividad, detalles), termino)) return false;
    if (opciones.filtro === 'canceladas') return actividadEstaCancelada(actividad);
    if (actividadEstaCancelada(actividad)) return false;
    const pasada = actividadEstaPasada(actividad, opciones.ahora);
    return opciones.filtro === 'pasadas' ? pasada : !pasada;
  });
}
