// Archivo: mobile/src/presentation/utils/FormatearDatosSeguimiento.ts
import type { ViajeDto } from '../../data/datasources/ViajesApi';

export function horaSalida(viaje: Pick<ViajeDto, 'fecha_salida' | 'fecha_salida_local'>): string {
  const fechaLocal = !viaje.fecha_salida && viaje.fecha_salida_local ? new Date(viaje.fecha_salida_local) : null;
  const fechaUtc = new Date(viaje.fecha_salida);
  const salida = fechaLocal && Number.isFinite(fechaLocal.getTime())
    ? fechaLocal
    : fechaUtc;
  return Number.isNaN(salida.getTime())
    ? ''
    : salida.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatoEta(segundos?: number | null): string {
  if (segundos === null || segundos === undefined || !Number.isFinite(segundos) || segundos < 0) return 'Calculando llegada…';
  if (segundos < 60) return 'Menos de 1 min';
  const minutos = Math.round(segundos / 60);
  if (minutos < 60) return minutos + ' min';
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto ? horas + ' h ' + resto + ' min' : horas + ' h';
}

export function formatoDistancia(metros?: number | null): string {
  if (metros === null || metros === undefined || !Number.isFinite(metros) || metros < 0) return 'Distancia no disponible';
  if (metros < 1000) return Math.round(metros) + ' m';
  return (metros / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' km';
}

export function formatoPesos(importe: number): string {
  return importe.toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2,
  });
}
