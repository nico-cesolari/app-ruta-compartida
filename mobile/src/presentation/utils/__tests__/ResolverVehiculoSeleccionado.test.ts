// Archivo: mobile/src/presentation/utils/__tests__/ResolverVehiculoSeleccionado.test.ts
import type { VehiculoConductorDto } from '../../../data/datasources/ViajesApi';
import { resolverVehiculoSeleccionado } from '../ResolverVehiculoSeleccionado';

function crearVehiculo(
  id: string,
  cambios: Partial<VehiculoConductorDto> = {},
): VehiculoConductorDto {
  return {
    id,
    marca_modelo: 'Toyota Corolla',
    marca: 'Toyota',
    modelo: 'Corolla',
    version: null,
    tipo_vehiculo: 'auto',
    anio: 2022,
    patente: 'AA123BB',
    color: 'Blanco',
    foto_vehiculo: null,
    estado: 'activo',
    es_principal: false,
    creado: '2026-01-01T00:00:00Z',
    actualizado: '2026-01-01T00:00:00Z',
    revision: 1,
    ...cambios,
  };
}

describe('resolverVehiculoSeleccionado', () => {
  it('conserva el vehículo elegido aunque otro sea el principal', () => {
    const principal = crearVehiculo('principal', { es_principal: true });
    const elegido = crearVehiculo('elegido');

    expect(resolverVehiculoSeleccionado([principal, elegido], 'elegido')?.id)
      .toBe('elegido');
  });

  it('usa el principal cuando el vehículo anterior ya no está activo', () => {
    const baja = crearVehiculo('anterior', { estado: 'baja' });
    const principal = crearVehiculo('principal', { es_principal: true });

    expect(resolverVehiculoSeleccionado([baja, principal], 'anterior')?.id)
      .toBe('principal');
  });

  it('usa el primer vehículo activo si todavía no hay principal', () => {
    const baja = crearVehiculo('baja', { estado: 'baja' });
    const primero = crearVehiculo('primero');
    const segundo = crearVehiculo('segundo');

    expect(resolverVehiculoSeleccionado([baja, primero, segundo], null)?.id)
      .toBe('primero');
  });

  it('no selecciona vehículos activos cuya patente sigue pendiente de verificación', () => {
    const pendiente = crearVehiculo('pendiente', {
      es_principal: true,
      estado_patente: 'pendiente_verificacion',
    });
    const verificado = crearVehiculo('verificado');

    expect(resolverVehiculoSeleccionado([pendiente, verificado], 'pendiente')?.id)
      .toBe('verificado');
  });

  it('devuelve null si todos los vehículos activos tienen la patente pendiente', () => {
    const pendiente = crearVehiculo('pendiente', {
      estado_patente: 'pendiente_verificacion',
    });

    expect(resolverVehiculoSeleccionado([pendiente], null)).toBeNull();
  });

  it('devuelve null si la flota no tiene vehículos activos', () => {
    const baja = crearVehiculo('baja', { estado: 'baja' });

    expect(resolverVehiculoSeleccionado([baja], null)).toBeNull();
  });
});
