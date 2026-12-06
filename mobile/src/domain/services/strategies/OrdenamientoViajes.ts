/**
 * Archivo: mobile/src/domain/services/strategies/OrdenamientoViajes.ts
 * Responsabilidad: Ordena viajes por salida, precio o valoración mediante algoritmos intercambiables.
 * Diseño de sistemas: Strategy: cada algoritmo respeta el mismo contrato y se elige por un criterio explícito.
 * Principio SOLID: OCP: se puede añadir una estrategia sin agregar condicionales a cada pantalla.
 * @ruta-compartida-doc:v1:start
 * Diseño: Contrato Strategy: todas las estrategias reciben la misma colección de Ride y devuelven Ride[] ordenado.
 * Diseño: Regla de diseño: ordenar crea una copia para evitar mutar datos compartidos por otras vistas.
 * Diseño: Extensión: un nuevo criterio se registra en el mapa estrategias sin mover el algoritmo a los componentes.
 * @ruta-compartida-doc:v1:end
 */
import type { Ride } from '../../entities/Ride';

export type CriterioOrdenamientoViajes = 'salida' | 'precio' | 'valoracion';

/**
 * Estrategia de ordenamiento reemplazable.
 * Cada estrategia recibe las mismas entidades de dominio y no conoce la UI ni la API.
 */
export interface EstrategiaOrdenamientoViajes {
  ordenar(viajes: readonly Ride[]): Ride[];
}

function timestampSalida(viaje: Ride): number {
  const timestamp = viaje.fechaSalidaISO ? Date.parse(viaje.fechaSalidaISO) : Number.NaN;
  return Number.isFinite(timestamp) ? timestamp : Number.POSITIVE_INFINITY;
}

const porSalida: EstrategiaOrdenamientoViajes = {
  ordenar: viajes => [...viajes].sort((a, b) =>
    timestampSalida(a) - timestampSalida(b) || a.id.localeCompare(b.id),
  ),
};

const porPrecio: EstrategiaOrdenamientoViajes = {
  ordenar: viajes => [...viajes].sort((a, b) =>
    a.precio - b.precio || timestampSalida(a) - timestampSalida(b) || a.id.localeCompare(b.id),
  ),
};

const porValoracion: EstrategiaOrdenamientoViajes = {
  ordenar: viajes => [...viajes].sort((a, b) =>
    b.valoracion - a.valoracion || timestampSalida(a) - timestampSalida(b) || a.id.localeCompare(b.id),
  ),
};

const estrategias: Record<CriterioOrdenamientoViajes, EstrategiaOrdenamientoViajes> = {
  salida: porSalida,
  precio: porPrecio,
  valoracion: porValoracion,
};

/** Devuelve una copia ordenada; nunca muta el listado que comparte la pantalla. */
export function ordenarViajes(
  viajes: readonly Ride[],
  criterio: CriterioOrdenamientoViajes = 'salida',
): Ride[] {
  return estrategias[criterio].ordenar(viajes);
}
