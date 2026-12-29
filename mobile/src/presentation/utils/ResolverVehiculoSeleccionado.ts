// Archivo: mobile/src/presentation/utils/ResolverVehiculoSeleccionado.ts
import type { VehiculoConductorDto } from '../../data/datasources/ViajesApi';

/** Solo una unidad activa y con patente verificada puede asociarse a una publicación. */
export function vehiculoDisponibleParaPublicar(vehiculo: VehiculoConductorDto): boolean {
  return vehiculo.estado === 'activo'
    && vehiculo.estado_patente === 'verificada'
    && Number.isInteger(vehiculo.asientos_pasajeros)
    && Number(vehiculo.asientos_pasajeros) >= 1
    && Number(vehiculo.asientos_pasajeros) <= 60;
}

/**
 * Conserva exclusivamente la elección explícita del conductor para esta publicación.
 * No existe una unidad predeterminada ni se elige la primera de la lista como alternativa.
 */
export function resolverVehiculoSeleccionado(
  vehiculos: VehiculoConductorDto[],
  vehiculoPreferidoId: string | null,
): VehiculoConductorDto | null {
  if (!vehiculoPreferidoId) return null;
  return vehiculos.find(vehiculo =>
    vehiculo.id === vehiculoPreferidoId && vehiculoDisponibleParaPublicar(vehiculo),
  ) ?? null;
}
