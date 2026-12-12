// Archivo: mobile/src/presentation/utils/SolicitudesViaje.utils.ts
/**
 * Funciones puras para presentar y filtrar los pedidos de viaje.
 * No dependen de React, la API ni el estado de navegación.
 */

/** Compara origen y destino ignorando mayúsculas, espacios y tildes. */
export function coincideBusquedaSolicitud(
  origen: string | null | undefined,
  destino: string | null | undefined,
  consulta: string,
): boolean {
  const normalizar = (valor: string | null | undefined) => String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  const termino = normalizar(consulta);
  if (!termino) return true;

  return normalizar(origen).includes(termino)
    || normalizar(destino).includes(termino);
}

/** Resumen de alertas que comparten el mismo recorrido y sentido. */
export interface ResumenRutaSolicitud {
  origen: string;
  destino: string;
  cantidad: number;
}

/** Agrupa alertas por origen y destino, ignorando diferencias de tildes, mayúsculas y espacios. */
export function agruparSolicitudesPorRuta<T extends {
  origen?: string | null;
  destino?: string | null;
}>(solicitudes: T[]): ResumenRutaSolicitud[] {
  const normalizar = (valor: string) => valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-AR')
    .trim()
    .replace(/\s+/g, ' ');
  const grupos = new Map<string, ResumenRutaSolicitud>();

  for (const solicitud of solicitudes) {
    const origen = String(solicitud.origen ?? '').trim().replace(/\s+/g, ' ');
    const destino = String(solicitud.destino ?? '').trim().replace(/\s+/g, ' ');
    if (!origen || !destino) continue;

    const clave = JSON.stringify([normalizar(origen), normalizar(destino)]);
    const existente = grupos.get(clave);
    if (existente) existente.cantidad += 1;
    else grupos.set(clave, { origen, destino, cantidad: 1 });
  }

  return [...grupos.values()].sort((a, b) =>
    b.cantidad - a.cantidad
    || a.origen.localeCompare(b.origen, 'es-AR')
    || a.destino.localeCompare(b.destino, 'es-AR'),
  );
}

/** Resume la salida con referencias relativas cuando corresponde. */
export function fechaSalidaSolicitud(valor: string, ahora = new Date()): string {
  const texto = String(valor ?? '').trim();
  // YYYY-MM-DD representa una fecha local, no un instante UTC.
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  const fecha = soloFecha
    ? new Date(Number(soloFecha[1]), Number(soloFecha[2]) - 1, Number(soloFecha[3]), 12)
    : new Date(texto);
  if (Number.isNaN(fecha.getTime())) return 'Fecha y horario a confirmar';

  const hora = soloFecha ? '' : fecha.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const sufijoHora = hora ? ' · ' + hora : '';
  const mismoDia = fecha.getFullYear() === ahora.getFullYear()
    && fecha.getMonth() === ahora.getMonth()
    && fecha.getDate() === ahora.getDate();
  if (mismoDia) return 'Hoy' + sufijoHora;

  const manana = new Date(ahora);
  manana.setDate(manana.getDate() + 1);
  const diaSiguiente = fecha.getFullYear() === manana.getFullYear()
    && fecha.getMonth() === manana.getMonth()
    && fecha.getDate() === manana.getDate();
  if (diaSiguiente) return 'Mañana' + sufijoHora;

  const dia = fecha.toLocaleDateString('es-AR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).replace(/[.,]/g, '');
  return dia + sufijoHora;
}
