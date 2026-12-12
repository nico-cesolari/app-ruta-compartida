// Archivo: mobile/src/modules/viajes/data/RideMapper.test.ts
import type { ViajeDto } from './dto/ViajesDtos';
import { mapearViaje } from './RideMapper';

function dto(cambios: Partial<ViajeDto> = {}): ViajeDto {
  return {
    id: 'viaje-1',
    conductor_id: 'conductor-1',
    conductor_nombre: 'Conductor',
    fecha_salida: '2026-12-01T15:00:00.000Z',
    origen_tipo: 'lugar',
    origen: 'Villa María',
    destino_tipo: 'lugar',
    destino: 'Córdoba',
    asientos_totales: 4,
    asientos_disponibles: 3,
    precio_por_asiento: 2500,
    descripcion: '',
    acepta_paquetes: false,
    estado: 'publicado',
    ...cambios,
  };
}

describe('mapearViaje', () => {
  it('formatea la salida en la zona horaria de Argentina independientemente del dispositivo', () => {
    const viaje = mapearViaje(dto({
      fecha_salida: '2026-12-01T02:30:00.000Z',
    }));

    expect(viaje.salida).toContain('30');
    expect(viaje.salida).toContain('23:30');
  });

  it('normaliza cantidades negativas y valores numéricos no finitos', () => {
    const viaje = mapearViaje(dto({
      conductor_viajes: -2,
      asientos_totales: Number.POSITIVE_INFINITY,
      asientos_disponibles: Number.NaN,
      precio_por_asiento: Number.NaN,
      precio_envio: Number.POSITIVE_INFINITY,
      duracion_minutos: Number.NaN,
    }));

    expect(viaje.conductorViajes).toBe(0);
    expect(viaje.asientosTotales).toBe(0);
    expect(viaje.asientosLibres).toBe(0);
    expect(viaje.precio).toBe(0);
    expect(viaje.precioEnvio).toBe(0);
    expect(viaje.duracionMinutos).toBeNull();
  });

  it('mapea las coordenadas de origen y destino para la visualización en el mapa', () => {
    const viaje = mapearViaje(dto({
      origen_latitud: -32.40751,
      origen_longitud: -63.24016,
      destino_latitud: -31.417743,
      destino_longitud: -64.189601,
    }));

    expect(viaje.origenLatitud).toBe(-32.40751);
    expect(viaje.origenLongitud).toBe(-63.24016);
    expect(viaje.destinoLatitud).toBe(-31.417743);
    expect(viaje.destinoLongitud).toBe(-64.189601);
  });

  it('limita la valoración y la precisión monetaria a rangos válidos', () => {
    const viaje = mapearViaje(dto({
      valoracion: 8.7,
      moneda_decimales: 99,
    }));

    expect(viaje.valoracion).toBe(5);
    expect(viaje.monedaDecimales).toBe(4);
  });



  it('conserva la versión del vehículo capturada en el viaje', () => {
    const viaje = mapearViaje(dto({
      vehiculo_marca_modelo: 'Toyota Corolla',
      vehiculo_version: 'XEI Pack',
    }));

    expect(viaje.vehiculoVersion).toBe('XEI Pack');
  });

  it('mantiene la versión ausente como null para viajes anteriores', () => {
    const viaje = mapearViaje(dto({ vehiculo_version: null }));

    expect(viaje.vehiculoVersion).toBeNull();
  });

  it('conserva los valores válidos y permite viajes gratuitos', () => {
    const viaje = mapearViaje(dto({
      asientos_totales: 4.9,
      asientos_disponibles: 2.8,
      precio_por_asiento: 0,
      valoracion: 4.5,
      duracion_minutos: 125.9,
      moneda_decimales: 2,
    }));

    expect(viaje.asientosTotales).toBe(4);
    expect(viaje.asientosLibres).toBe(2);
    expect(viaje.precio).toBe(0);
    expect(viaje.valoracion).toBe(4.5);
    expect(viaje.duracionMinutos).toBe(125);
    expect(viaje.monedaDecimales).toBe(2);
  });
});
