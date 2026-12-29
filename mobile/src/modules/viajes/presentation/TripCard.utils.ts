// Archivo: mobile/src/modules/viajes/presentation/TripCard.utils.ts
// ¿Para qué sirve? Prepara textos y estados derivados para representar una tarjeta de viaje.
// ¿Qué hace? Normaliza localidades y formatea fecha, duración, salida, disponibilidad e íconos.

import type { Ride } from '../domain/Ride';
import { formatearDuracion, formatearFechaHoraRuta } from '../../../core/utils/formato';

export interface LugarVisible {
  ciudad: string;
  provincia: string;
}

/** Quita marcadores de datos demo sin alterar el nombre real de la localidad. */
export function quitarDatosDePrueba(valor?: string | null): string {
  return (valor ?? '')
    .replace(/\s*[·–-]?\s*\b(demo|prueba|test)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[,·–-]+\s*$/, '')
    .trim();
}

/** Separa ciudad y provincia sin inferir información que no venga del servidor. */
export function separarLugar(valor?: string | null): LugarVisible {
  const limpio = quitarDatosDePrueba(valor).split('·')[0].trim();
  const partes = limpio.split(',').map(parte => parte.trim()).filter(Boolean);
  const ciudad = partes[0] || 'Localidad a confirmar';
  const provincia = partes[1] && !/^argentina$/i.test(partes[1]) ? partes[1] : '';
  return {
    ciudad,
    provincia: provincia.toLocaleLowerCase('es-AR') === ciudad.toLocaleLowerCase('es-AR') ? '' : provincia,
  };
}

/** Formatea la salida con el calendario de Córdoba y reloj de 24 horas.
 * Si falta una fecha ISO válida, conserva el horario legible que ya entrega el servicio.
 */
export function fechaMetadata(viaje: Ride): string {
  const fecha = viaje.fechaSalidaISO ? new Date(viaje.fechaSalidaISO) : null;
  if (!fecha || Number.isNaN(fecha.getTime())) {
    return (viaje.salida || 'Horario a confirmar').replace(/(\d{1,2}:\d{2})(?::\d{2})/g, '$1');
  }
  return formatearFechaHoraRuta(fecha);
}

/**
 * Calcula una llegada aproximada solo cuando la API informa fecha y duración.
 * Mantiene el calendario de Córdoba; si llega al día siguiente, conserva esa referencia.
 */
export function horaLlegadaEstimada(viaje: Ride): string | null {
  const duracion = viaje.duracionMinutos;
  if (!viaje.fechaSalidaISO || typeof duracion !== 'number' || !Number.isFinite(duracion) || duracion <= 0) return null;

  const salida = new Date(viaje.fechaSalidaISO);
  if (Number.isNaN(salida.getTime())) return null;
  const llegada = new Date(salida.getTime() + duracion * 60000);
  const etiqueta = formatearFechaHoraRuta(llegada, salida);
  if (etiqueta === 'Fecha a confirmar') return null;
  return etiqueta.startsWith('Hoy · ') ? etiqueta.slice('Hoy · '.length) : etiqueta;
}

/** Evita repetir una provincia debajo de ambos extremos cuando es la misma. */
export function debeMostrarProvinciaEnRuta(provinciaActual: string, provinciaOtra: string): boolean {
  const normalizar = (valor: string) => valor
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-AR');
  const actual = normalizar(provinciaActual);
  const otra = normalizar(provinciaOtra);
  return Boolean(actual && (!otra || actual !== otra));
}

/** Convierte minutos a una duración compacta para etiquetas de viaje. */
export function duracionLegible(minutos: number): string {
  return formatearDuracion(minutos);
}

/** Calcula los minutos hasta la salida; devuelve null cuando no existe fecha ISO válida. */
export function minutosParaSalida(viaje: Ride, ahora: number): number | null {
  if (!viaje.fechaSalidaISO) return null;
  const salida = new Date(viaje.fechaSalidaISO).getTime();
  if (!Number.isFinite(salida)) return null;
  // Floor conserva los segundos negativos: una salida de hace 20 segundos ya no puede reservarse.
  return Math.floor((salida - ahora) / 60000);
}

/** Normaliza datos de disponibilidad externos antes de habilitar una reserva. */
export function normalizarAsientosDisponibles(cantidad: number): number {
  if (!Number.isFinite(cantidad)) return 0;
  return Math.max(0, Math.floor(cantidad));
}

/** Produce el texto accesible y visible de disponibilidad de asientos. */
export function resumenAsientos(cantidad: number): string {
  const disponibles = normalizarAsientosDisponibles(cantidad);
  if (disponibles === 0) return 'Sin lugares disponibles';
  if (disponibles === 1) return 'Queda 1 lugar';
  return `Quedan ${disponibles} lugares`;
}

/** Selecciona un ícono estable a partir de metadatos explícitos del evento. */
export function iconoEventoSeleccionado(
  iconoOpcional?: string | null,
  nombreEvento?: string,
): 'sun' | 'music' | 'activity' | 'calendar' {
  const icono = (iconoOpcional || '').trim().toLocaleLowerCase('es-AR');
  const nombre = (nombreEvento || '').toLocaleLowerCase('es-AR');
  if (/trigo|cosecha|espiga|harvest|wheat/.test(icono) || /trigo|cosecha|espiga/.test(nombre)) return 'sun';
  if (/music|musica|música|recital/.test(icono) || /recital|concierto|música|musica/.test(nombre)) return 'music';
  if (/deporte|futbol|fútbol|pelota|sport|trophy/.test(icono) || /deporte|fútbol|futbol|partido|torneo|club/.test(nombre)) return 'activity';
  return 'calendar';
}

/** Indica cuánto falta para la salida de un viaje próximo. */
export function textoSalePronto(minutos: number | null): string {
  return minutos !== null && minutos > 0 ? `Sale en ${duracionLegible(minutos)}` : 'Sale pronto';
}

/** Resume la disponibilidad y destaca el último lugar. */
export function etiquetaLugaresLibres(libres: number): string {
  if (libres <= 0) return 'Sin lugares disponibles';
  return libres === 1 ? '¡Último lugar!' : `${libres} lugares libres`;
}
