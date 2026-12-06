// Archivo: mobile/src/presentation/utils/MisViajes.utils.ts
// ¿Para qué sirve? Define los textos derivados que presenta el listado de viajes del conductor.
// ¿Qué hace? Formatea estados y fechas sin mezclar presentación con consultas ni acciones.

import type { ViajeDto } from '../../modules/viajes';
import { formatearFechaHoraRuta } from '../../core/utils/formato';

/** Normaliza la cantidad de plazas y calcula el porcentaje que sigue disponible. */
export function calcularDisponibilidadAsientos(total: number, disponibles: number) {
  const totalSeguro = Number.isFinite(Number(total))
    ? Math.max(0, Math.floor(Number(total)))
    : 0;
  const disponiblesSeguros = totalSeguro > 0 && Number.isFinite(Number(disponibles))
    ? Math.max(0, Math.min(totalSeguro, Math.floor(Number(disponibles))))
    : 0;

  return {
    total: totalSeguro,
    disponibles: disponiblesSeguros,
    porcentajeDisponibles: totalSeguro > 0
      ? Math.round((disponiblesSeguros / totalSeguro) * 100)
      : 0,
  };
}

/**
 * Resume la ocupación usando los identificadores autoritativos que devuelve el backend.
 * Las solicitudes pendientes forman parte de las reservadas, pero no de las confirmadas.
 */
export function calcularResumenCapacidadAsientos(viaje: Pick<
  ViajeDto,
  | 'asientos_totales'
  | 'asientos_disponibles'
  | 'layout_asientos'
  | 'asientos_reservados'
  | 'asientos_reservados_pendientes'
  | 'asientos_ocupados'
  | 'asientos_ocupados_conductor'
  | 'asientos_no_disponibles'
>) {
  const disponibilidad = calcularDisponibilidadAsientos(
    viaje.asientos_totales,
    viaje.asientos_disponibles,
  );
  const tieneDetalleEstados = [
    viaje.asientos_reservados,
    viaje.asientos_reservados_pendientes,
    viaje.asientos_ocupados,
    viaje.asientos_ocupados_conductor,
    viaje.asientos_no_disponibles,
  ].some(Array.isArray);
  const idsLayout = Array.isArray(viaje.layout_asientos) && viaje.layout_asientos.length > 0
    ? new Set(
      viaje.layout_asientos
        .filter(asiento => asiento.rol !== 'conductor')
        .map(asiento => asiento.id),
    )
    : null;
  const normalizarIds = (valor?: string[] | null) => new Set(
    (Array.isArray(valor) ? valor : [])
      .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      .map(id => id.trim())
      .filter(id => !idsLayout || idsLayout.has(id)),
  );

  const noDisponibles = normalizarIds(viaje.asientos_no_disponibles);
  const acompanantes = normalizarIds(viaje.asientos_ocupados_conductor);
  noDisponibles.forEach(id => acompanantes.delete(id));

  const pendientes = normalizarIds(viaje.asientos_reservados_pendientes);
  noDisponibles.forEach(id => pendientes.delete(id));
  acompanantes.forEach(id => pendientes.delete(id));

  // En versiones anteriores del contrato, asientos_ocupados ya incluía acompañantes.
  const idsReservados = Array.isArray(viaje.asientos_reservados)
    ? normalizarIds(viaje.asientos_reservados)
    : normalizarIds(viaje.asientos_ocupados);
  noDisponibles.forEach(id => idsReservados.delete(id));
  acompanantes.forEach(id => idsReservados.delete(id));
  pendientes.forEach(id => idsReservados.delete(id));

  return {
    ...disponibilidad,
    confirmadas: Math.min(disponibilidad.total, idsReservados.size),
    pendientes: Math.min(disponibilidad.total, pendientes.size),
    acompanantes: Math.min(disponibilidad.total, acompanantes.size),
    noDisponibles: Math.min(disponibilidad.total, noDisponibles.size),
    tieneDetalleEstados,
  };
}

/** Convierte el estado de backend en una etiqueta visible y estable. */
export function estadoTexto(estado: ViajeDto['estado']): string {
  if (estado === 'finalizado') return 'Finalizado';
  if (estado === 'cancelado') return 'Cancelado';
  if (estado === 'completo') return 'Completo';
  return 'Publicado';
}

/** Usa el formateador común de fechas para la salida de publicaciones. */
export function fechaViajeLegible(valor: string, ahora = new Date()): string {
  return formatearFechaHoraRuta(valor, ahora);
}

/** Etiqueta estable para separar visualmente la lista por día de salida. */
export function etiquetaGrupoFechaViaje(valor: string, ahora = new Date()): string {
  const etiqueta = fechaViajeLegible(valor, ahora);
  const separador = etiqueta.indexOf(' · ');
  return (separador >= 0 ? etiqueta.slice(0, separador) : etiqueta)
    .toLocaleUpperCase('es-AR');
}

/** Compara el texto buscado con origen y destino ignorando tildes y mayúsculas. */
export function coincideBusquedaRuta(
  origen: string | null | undefined,
  destino: string | null | undefined,
  consulta: string,
): boolean {
  const normalizar = (valor: string | null | undefined) =>
    String(valor ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const termino = normalizar(consulta);
  if (!termino) return true;

  return normalizar(origen).includes(termino)
    || normalizar(destino).includes(termino);
}
