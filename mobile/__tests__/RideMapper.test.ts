/**
 * Archivo: mobile/__tests__/RideMapper.test.ts
 * Responsabilidad: Verifica el comportamiento de «ride mapper.test».
 * Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
 * Principio SOLID: SRP: un escenario observable por prueba.
 * @ruta-compartida-doc:v1:start
 * Diseño: Prueba de contrato del mapper: convierte DTO externos al modelo interno Ride.
 * Diseño: Los casos cubiertos documentan formatos aceptados y valores normalizados en la frontera de infraestructura.
 * Diseño: Separar estas pruebas de la red permite ejecutarlas de forma determinista y rápida.
 * @ruta-compartida-doc:v1:end
 */
import { mapearViaje } from '../src/data/mappers/RideMapper';
import type { EventoDto, ViajeDto } from '../src/data/datasources/ViajesApi';

const dto: ViajeDto = {
  id: 'viaje-demo',
  conductor_id: 'conductor-1',
  conductor_nombre: 'María',
  fecha_salida: '2026-11-02T10:00:00-03:00',
  fecha_salida_local: '2026-11-02',
  origen_tipo: 'evento',
  origen: 'Fiesta del Trigo',
  origen_evento_id: 'evento-1',
  destino_tipo: 'lugar',
  destino: 'Villa María, Córdoba',
  asientos_totales: 4,
  asientos_disponibles: 2,
  precio_por_asiento: 3500,
  descripcion: 'Viaje de prueba',
  acepta_paquetes: true,
  acepta_mascotas: true,
  condiciones_mascotas: 'Mascotas pequeñas en transportadora',
  acepta_bebes: true,
  condiciones_bebes: 'Coordinar sillita infantil antes del viaje',
  estado: 'publicado',
  metodo_pago: 'transferencia',
  asientos_ocupados: ['front_right'],
};

const evento: EventoDto = {
  id: 'evento-1',
  nombre: 'Fiesta Nacional del Trigo',
  ubicacion: 'Leones, Córdoba',
  descripcion: 'Evento de prueba',
  icono: 'wheat',
};

describe('mapearViaje (Adapter)', () => {
  it('adapta DTO y completa los datos del evento relacionados', () => {
    const viaje = mapearViaje(dto, new Map([[evento.id, evento]]));

    expect(viaje.id).toBe('viaje-demo');
    expect(viaje.conductor).toBe('María');
    expect(viaje.asientosLibres).toBe(2);
    expect(viaje.asientosTotales).toBe(4);
    expect(viaje.metodosPago).toEqual(['transferencia']);
    expect(viaje.aceptaMascotas).toBe(true);
    expect(viaje.condicionesMascotas).toBe('Mascotas pequeñas en transportadora');
    expect(viaje.aceptaBebes).toBe(true);
    expect(viaje.condicionesBebes).toBe('Coordinar sillita infantil antes del viaje');
    expect(viaje.asientosBloqueados).toEqual(['front_right']);
    expect(viaje.origenEventoNombre).toBe('Fiesta Nacional del Trigo');
    expect(viaje.origenEventoUbicacion).toBe('Leones, Córdoba');
    expect(viaje.origenEventoIcono).toBe('wheat');
    expect(viaje.fechaSalidaISO).toBe(dto.fecha_salida);
  });

  it('conserva el código ISO, el símbolo y la precisión del precio del viaje', () => {
    const viaje = mapearViaje({
      ...dto,
      moneda_codigo: 'TST',
      moneda_simbolo: 'T$',
      moneda_decimales: 0,
    }, new Map());

    expect(viaje.monedaCodigo).toBe('TST');
    expect(viaje.monedaSimbolo).toBe('T$');
    expect(viaje.monedaDecimales).toBe(0);
  });

  it('prioriza la ubicación e ícono del evento incluidos en el DTO del viaje', () => {
    const viaje = mapearViaje({
      ...dto,
      origen_evento_ubicacion: 'Leones, Córdoba',
      origen_evento_icono: 'festival',
    });

    expect(viaje.origenEventoUbicacion).toBe('Leones, Córdoba');
    expect(viaje.origenEventoIcono).toBe('festival');
  });

  it('tolera que el evento relacionado no esté disponible', () => {
    const viaje = mapearViaje(dto, new Map());

    expect(viaje.origenEventoNombre).toBe('Fiesta del Trigo');
    expect(viaje.origenEventoUbicacion).toBeNull();
    expect(viaje.metodosPago).toEqual(['transferencia']);
  });

  it('no confunde políticas ausentes con una negativa del conductor', () => {
    const viaje = mapearViaje({
      ...dto,
      acepta_mascotas: undefined,
      acepta_bebes: undefined,
    }, new Map());

    expect(viaje.aceptaMascotas).toBeUndefined();
    expect(viaje.aceptaBebes).toBeUndefined();
  });
});
