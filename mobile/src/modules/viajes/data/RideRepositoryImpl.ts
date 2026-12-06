// Archivo: mobile/src/modules/viajes/data/RideRepositoryImpl.ts
// Responsabilidad: adapta las respuestas HTTP de viajes al dominio.
// Los datos públicos del evento llegan junto al viaje para evitar una segunda consulta.

import { AppError } from '../../../core/errors/AppError';
import type { Ride } from '../domain/Ride';
import type { PaginaViajes, RideRepository } from '../domain/RideRepository';
import type { FiltrosViaje } from '../domain/FiltrosViaje';
import type { ViajeDto } from './dto/ViajesDtos';
import { mapearViaje } from './RideMapper';

/** Contrato mínimo de lectura; mantiene el repositorio desacoplado de la API completa. */
export interface FuenteLecturaViajes {
  buscarViajes(filtros?: FiltrosViaje, signal?: AbortSignal): Promise<ViajeDto[]>;
  buscarViajesPagina?(
    filtros?: FiltrosViaje,
    cursor?: string | null,
    limite?: number,
    signal?: AbortSignal,
  ): Promise<{ viajes: ViajeDto[]; siguienteCursor: string | null }>;
}

export class RideRepositoryImpl implements RideRepository {
  constructor(private readonly viajesApi: FuenteLecturaViajes) {}

  /** Una única lectura trae viajes y metadatos de sus eventos asociados. */
  async obtenerDisponibles(filtros?: FiltrosViaje, signal?: AbortSignal): Promise<Ride[]> {
    const viajes = signal
      ? await this.viajesApi.buscarViajes(filtros, signal)
      : await this.viajesApi.buscarViajes(filtros);
    this.verificarConsultaActiva(signal);
    return viajes.map(viaje => mapearViaje(viaje));
  }

  /** Lee una página keyset y conserva un fallback para gateways HTTP anteriores. */
  async obtenerDisponiblesPagina(
    filtros?: FiltrosViaje,
    cursor?: string | null,
    limite = 30,
    signal?: AbortSignal,
  ): Promise<PaginaViajes> {
    if (!this.viajesApi.buscarViajesPagina) {
      const viajes = signal
        ? await this.obtenerDisponibles(filtros, signal)
        : await this.obtenerDisponibles(filtros);
      return { viajes, siguienteCursor: null };
    }
    const pagina = signal
      ? await this.viajesApi.buscarViajesPagina(filtros, cursor, limite, signal)
      : await this.viajesApi.buscarViajesPagina(filtros, cursor, limite);
    this.verificarConsultaActiva(signal);
    return {
      viajes: pagina.viajes.map(viaje => mapearViaje(viaje)),
      siguienteCursor: pagina.siguienteCursor ?? null,
    };
  }

  /** Evita devolver un resultado aparentemente válido después de cancelar la lectura. */
  private verificarConsultaActiva(signal?: AbortSignal): void {
    if (signal?.aborted) {
      throw new AppError('La consulta fue cancelada.', 'CANCELADO');
    }
  }
}
