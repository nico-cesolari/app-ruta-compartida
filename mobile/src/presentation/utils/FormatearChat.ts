// Archivo: mobile/src/presentation/utils/FormatearChat.ts
/** Formateadores de presentación del chat, usando el calendario de Córdoba. */
import { formatearFechaHoraRuta } from '../../core/utils/formato';

function claveDiaArgentina(fecha: Date): string {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Cordoba',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha);
  const valor = (tipo: string) => partes.find(parte => parte.type === tipo)?.value ?? '';
  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}

function claveDiaAnteriorArgentina(fecha: Date): string {
  const [anio, mes, dia] = claveDiaArgentina(fecha).split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia - 1)).toISOString().slice(0, 10);
}

function horaArgentina(fecha: Date): string {
  return fecha.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Argentina/Cordoba',
  });
}

export function fechaHoraCorta(valor?: string | null, referencia = new Date()): string {
  if (!valor) return '';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return '';
  return formatearFechaHoraRuta(fecha, referencia);
}

export function horaLista(valor?: string | null, ahora = new Date()): string {
  if (!valor) return '';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime()) || Number.isNaN(ahora.getTime())) return '';
  const diferencia = ahora.getTime() - fecha.getTime();
  if (diferencia < -60_000) return formatearFechaHoraRuta(fecha, ahora);
  if (diferencia < 60_000) return 'Ahora';
  if (diferencia < 60 * 60_000) return `${Math.floor(diferencia / 60_000)} min`;
  if (diferencia < 24 * 60 * 60_000) return `${Math.floor(diferencia / (60 * 60_000))} h`;

  const diaFecha = claveDiaArgentina(fecha);
  const diaActual = claveDiaArgentina(ahora);
  if (diaFecha === diaActual) return `Hoy · ${horaArgentina(fecha)}`;
  if (diaFecha === claveDiaAnteriorArgentina(ahora)) return `Ayer · ${horaArgentina(fecha)}`;
  if (diferencia < 7 * 24 * 60 * 60_000) {
    return fecha.toLocaleDateString('es-AR', {
      weekday: 'short',
      timeZone: 'America/Argentina/Cordoba',
    }).replace(/[.,]/g, '');
  }
  return formatearFechaHoraRuta(fecha, ahora);
}

/** Normaliza acentos y mayúsculas para que la búsqueda funcione en español. */
export function normalizarTextoBusquedaChat(valor?: string | null): string {
  return (valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-AR')
    .trim();
}

export function etiquetaDiaChat(valor: string, ahora = new Date()): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime()) || Number.isNaN(ahora.getTime())) return '';
  const clave = claveDiaArgentina(fecha);
  if (clave === claveDiaArgentina(ahora)) return 'Hoy';
  if (clave === claveDiaAnteriorArgentina(ahora)) return 'Ayer';
  return fecha.toLocaleDateString('es-AR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    timeZone: 'America/Argentina/Cordoba',
  }).replace(/[.,]/g, '');
}
