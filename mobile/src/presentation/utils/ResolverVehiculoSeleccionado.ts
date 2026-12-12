// Archivo: mobile/src/presentation/utils/ResolverVehiculoSeleccionado.ts
import type { VehiculoConductorDto } from '../../data/datasources/ViajesApi';

/** Solo una unidad activa y con patente verificada puede asociarse a una publicación. */
export function vehiculoDisponibleParaPublicar(vehiculo: VehiculoConductorDto): boolean {
  return vehiculo.estado === 'activo'
    && vehiculo.estado_patente !== 'pendiente_verificacion';
}

/**
 * Conserva el vehículo elegido mientras siga habilitado para publicar.
 * Si dejó de estar disponible, prioriza el principal y luego el primer vehículo apto.
 */
export function resolverVehiculoSeleccionado(
  vehiculos: VehiculoConductorDto[],
  vehiculoPreferidoId: string | null,
): VehiculoConductorDto | null {
  const disponibles = vehiculos.filter(vehiculoDisponibleParaPublicar);
  return disponibles.find(vehiculo => vehiculo.id === vehiculoPreferidoId)
    ?? disponibles.find(vehiculo => vehiculo.es_principal)
    ?? disponibles[0]
    ?? null;
}
