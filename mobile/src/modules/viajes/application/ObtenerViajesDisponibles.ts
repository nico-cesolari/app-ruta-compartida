// Archivo: mobile/src/modules/viajes/application/ObtenerViajesDisponibles.ts
// ¿Para qué sirve? Expone el caso de uso para consultar viajes disponibles.
// ¿Qué hace? Envía los filtros al repositorio, que obtiene el resultado desde el backend.

import type { Ride } from '../domain/Ride';
import type { PaginaViajes, RideRepository } from '../domain/RideRepository';
import type { FiltrosViaje } from '../domain/FiltrosViaje';

/** Consulta al servidor los viajes que cumplen los criterios solicitados. */
export class GetAvailableRidesUseCase {
  constructor(private readonly rides: RideRepository) {}

  /** Delega la consulta y permite cancelar lecturas que dejaron de ser necesarias. */
  ejecutar(filtros?: FiltrosViaje, signal?: AbortSignal): Promise<Ride[]> {
    return signal
      ? this.rides.obtenerDisponibles(filtros, signal)
      : this.rides.obtenerDisponibles(filtros);
  }

  /** Devuelve una página ordenada por cursor; mantiene fallback para repositorios antiguos. */
  async ejecutarPagina(
    filtros?: FiltrosViaje,
    cursor?: string | null,
    limite = 30,
    signal?: AbortSignal,
  ): Promise<PaginaViajes> {
    if (this.rides.obtenerDisponiblesPagina) {
      return this.rides.obtenerDisponiblesPagina(filtros, cursor, limite, signal);
    }
    const viajes = signal
      ? await this.ejecutar(filtros, signal)
      : await this.ejecutar(filtros);
    return { viajes, siguienteCursor: null };
  }
}
