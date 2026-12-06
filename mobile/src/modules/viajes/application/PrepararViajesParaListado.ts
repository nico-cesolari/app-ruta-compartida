// Archivo: mobile/src/modules/viajes/application/PrepararViajesParaListado.ts
// Responsabilidad: aplicar criterios deterministas de ordenamiento a los viajes disponibles.

import type { Ride } from '../domain/Ride';

export type CriterioOrdenamientoViaje = 'recomendado' | 'salida' | 'precio' | 'valoracion';
export type DireccionOrdenamientoViaje = 'asc' | 'desc';

interface RangoPrecio {
  minimo: number | null;
  maximo: number | null;
}

const LIMITE_ASIENTOS_RECOMENDACION = 4;
const LIMITE_VIAJES_EXPERIENCIA = 20;

/** Usa valores neutros para señales ausentes y limita datos fuera de rango. */
function limitar01(valor: number): number {
  return Math.max(0, Math.min(1, valor));
}

function monedaNormalizada(viaje: Ride): string {
  return viaje.monedaCodigo?.trim().toUpperCase() || 'ARS';
}

function rangosPrecios(viajes: readonly Ride[]): Map<string, RangoPrecio> {
  const rangos = new Map<string, RangoPrecio>();
  viajes.forEach(viaje => {
    const precio = viaje.precio;
    if (!Number.isFinite(precio) || precio < 0) return;
    const moneda = monedaNormalizada(viaje);
    const rango = rangos.get(moneda);
    rangos.set(moneda, {
      minimo: rango?.minimo === null || rango?.minimo === undefined
        ? precio
        : Math.min(rango.minimo, precio),
      maximo: rango?.maximo === null || rango?.maximo === undefined
        ? precio
        : Math.max(rango.maximo, precio),
    });
  });
  return rangos;
}

/**
 * Puntúa cada señal de forma independiente:
 * precio 30%, valoración 30%, plazas disponibles 20%,
 * verificación 10% y experiencia publicada 10%.
 * Las señales desconocidas son neutrales; no se penalizan como si fueran malas.
 */
function puntuarRecomendacion(viaje: Ride, rango: RangoPrecio): number {
  let precio = 0.5;
  if (Number.isFinite(viaje.precio) && viaje.precio >= 0
    && rango.minimo !== null && rango.maximo !== null) {
    precio = rango.maximo === rango.minimo
      ? 0.5
      : 1 - limitar01((viaje.precio - rango.minimo) / (rango.maximo - rango.minimo));
  }

  const valoracion = Number.isFinite(viaje.valoracion) && viaje.valoracion > 0
    ? limitar01(viaje.valoracion / 5)
    : 0.5;
  const disponibilidad = Number.isFinite(viaje.asientosLibres) && viaje.asientosLibres >= 0
    ? limitar01(viaje.asientosLibres / LIMITE_ASIENTOS_RECOMENDACION)
    : 0.5;
  const verificacion = typeof viaje.conductorVerificado === 'boolean'
    ? Number(viaje.conductorVerificado)
    : 0.5;
  const experiencia = Number.isFinite(viaje.conductorViajes) && (viaje.conductorViajes ?? -1) >= 0
    ? limitar01((viaje.conductorViajes ?? 0) / LIMITE_VIAJES_EXPERIENCIA)
    : 0.5;

  return (
    precio * 30
    + valoracion * 30
    + disponibilidad * 20
    + verificacion * 10
    + experiencia * 10
  );
}

/**
 * Ordena recomendados según un índice contextual respecto de los viajes visibles.
 * El precio se normaliza dentro del mismo código de moneda del conjunto actual;
 * nunca se comparan montos ARS, USD u otras monedas entre sí.
 */
function ordenarPorRecomendacion(viajes: readonly Ride[]): Ride[] {
  const rangos = rangosPrecios(viajes);
  return viajes
    .map(viaje => ({
      viaje,
      puntaje: puntuarRecomendacion(viaje, rangos.get(monedaNormalizada(viaje)) ?? { minimo: null, maximo: null }),
    }))
    .sort((a, b) => (b.puntaje - a.puntaje) || a.viaje.id.localeCompare(b.viaje.id))
    .map(item => item.viaje);
}

/** Devuelve una copia de los viajes ordenada por criterio, sin mutar la colección original. */
export function prepararViajesParaListado(
  viajes: readonly Ride[],
  criterio: CriterioOrdenamientoViaje,
  direccion: DireccionOrdenamientoViaje = 'asc',
): Ride[] {
  if (criterio === 'recomendado') return ordenarPorRecomendacion(viajes);

  const factor = direccion === 'asc' ? 1 : -1;
  return [...viajes].sort((a, b) => {
    const valorA = criterio === 'precio'
      ? a.precio
      : criterio === 'valoracion'
        ? a.valoracion
        : Date.parse(a.fechaSalidaISO ?? '');
    const valorB = criterio === 'precio'
      ? b.precio
      : criterio === 'valoracion'
        ? b.valoracion
        : Date.parse(b.fechaSalidaISO ?? '');
    const validoA = Number.isFinite(valorA);
    const validoB = Number.isFinite(valorB);

    // Los datos ausentes o corruptos siempre quedan al final, en ambos sentidos.
    if (validoA !== validoB) return validoA ? -1 : 1;
    if (!validoA) return a.id.localeCompare(b.id);

    const comparacion = (valorA - valorB) * factor;
    return comparacion || a.id.localeCompare(b.id);
  });
}
