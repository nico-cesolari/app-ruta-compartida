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
    asientos_pasajeros: 4,
    anio: 2022,
    patente: 'AA123BB',
    color: 'Blanco',
    foto_vehiculo: null,
    estado: 'activo',
    estado_patente: 'verificada',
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

  it('devuelve null si la elección anterior ya no está activa', () => {
    const baja = crearVehiculo('anterior', { estado: 'baja' });
    const principal = crearVehiculo('principal', { es_principal: true });

    expect(resolverVehiculoSeleccionado([baja, principal], 'anterior')?.id)
      .toBeUndefined();
  });

  it('no selecciona automáticamente el primer vehículo disponible', () => {
    const baja = crearVehiculo('baja', { estado: 'baja' });
    const primero = crearVehiculo('primero', { es_principal: true });
    const segundo = crearVehiculo('segundo');

    expect(resolverVehiculoSeleccionado([baja, primero, segundo], null)?.id)
      .toBeUndefined();
  });

  it('no selecciona vehículos activos cuya patente sigue pendiente de verificación', () => {
    const pendiente = crearVehiculo('pendiente', {
      es_principal: true,
      estado_patente: 'pendiente_verificacion',
    });
    const verificado = crearVehiculo('verificado');

    expect(resolverVehiculoSeleccionado([pendiente, verificado], 'pendiente')?.id)
      .toBeUndefined();
  });

  it('devuelve null si todos los vehículos activos tienen la patente pendiente', () => {
    const pendiente = crearVehiculo('pendiente', {
      estado_patente: 'pendiente_verificacion',
    });

    expect(resolverVehiculoSeleccionado([pendiente], null)).toBeNull();
  });

  it('no permite seleccionar una unidad sin capacidad de pasajeros registrada', () => {
    const sinCapacidad = crearVehiculo('sin-capacidad', { asientos_pasajeros: undefined });
    expect(resolverVehiculoSeleccionado([sinCapacidad], 'sin-capacidad')).toBeNull();
  });

  it('devuelve null si la flota no tiene vehículos activos', () => {
    const baja = crearVehiculo('baja', { estado: 'baja' });

    expect(resolverVehiculoSeleccionado([baja], null)).toBeNull();
  });

  it('no considera disponible una unidad cuyo estado de patente no llegó', () => {
    const sinEstado = crearVehiculo('sin-estado', { estado_patente: undefined });

    expect(resolverVehiculoSeleccionado([sinEstado], 'sin-estado')).toBeNull();
  });
});
