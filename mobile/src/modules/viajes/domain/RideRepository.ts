/**
 * Archivo: mobile/src/modules/viajes/domain/RideRepository.ts
 * Responsabilidad: Declara el contrato de lectura de viajes que consume el dominio; no define cómo se obtiene la información.
 * Diseño de sistemas: Repository como puerto de salida en Arquitectura Hexagonal; Dependency Inversion aísla el dominio de HTTP.
 * Principio SOLID: ISP + DIP: contrato mínimo, implementable por la API o por un doble de prueba.
 * @ruta-compartida-doc:v1:start
 * Diseño: Puerto de salida: declara qué necesita el dominio, no la tecnología que lo satisface.
 * Diseño: ISP: el contrato se limita a consultar viajes con filtros del dominio.
 * Diseño: DIP: la implementación HTTP depende de este contrato; el dominio no importa la implementación.
 * @ruta-compartida-doc:v1:end
 */
import type { FiltrosViaje } from './FiltrosViaje';
import type { Ride } from './Ride';

export interface PaginaViajes {
  viajes: Ride[];
  siguienteCursor: string | null;
}

export interface RideRepository {
  obtenerDisponibles(filtros?: FiltrosViaje, signal?: AbortSignal): Promise<Ride[]>;
  obtenerDisponiblesPagina?(
    filtros?: FiltrosViaje,
    cursor?: string | null,
    limite?: number,
    signal?: AbortSignal,
  ): Promise<PaginaViajes>;
}
