// Archivo: mobile/__tests__/CargarDatosReservas.test.ts
import { cargarDatosReservas } from '../src/modules/reservas';
import type { ServiciosCargaReservas } from '../src/modules/reservas';

type Viaje = { id: string; origen: string; destino: string };
type Solicitud = { id: string; viaje_id: string };
type Detalle = { id: string; detalle: boolean };
type Servicios = ServiciosCargaReservas<string, Viaje, Solicitud, Detalle>;

function crearServicios(overrides: Partial<Servicios> = {}): Servicios {
  return {
    obtenerRoles: jest.fn().mockResolvedValue(['conductor', 'pasajero']),
    esConductor: roles => roles.includes('conductor'),
    esPasajero: roles => roles.includes('pasajero'),
    obtenerMisViajes: jest.fn().mockResolvedValue([
      { id: 'v1', origen: 'Villa María', destino: 'Córdoba' },
      { id: 'v2', origen: 'Rosario', destino: 'Santa Fe' },
    ]),
    obtenerMisSolicitudes: jest.fn().mockResolvedValue([
      { id: 's1', viaje_id: 'v1' },
      { id: 's2', viaje_id: 'v1' },
      { id: 's3', viaje_id: 'v2' },
    ]),
    obtenerDetalleViaje: jest.fn(async (id: string) => ({ id, detalle: true })),
    obtenerSolicitudes: jest.fn(async (viaje: Viaje) => [{ id: `r-${viaje.id}`, viaje_id: viaje.id }]),
    resumenViaje: viaje => `${viaje.origen} → ${viaje.destino}`,
    ...overrides,
  };
}

describe('cargarDatosReservas', () => {
  it('carga ambos roles y enriquece las solicitudes recibidas', async () => {
    const servicios = crearServicios();
    const resultado = await cargarDatosReservas(servicios);

    expect(resultado.roles).toEqual(['conductor', 'pasajero']);
    expect(resultado.viajesPropios).toHaveLength(2);
    expect(resultado.solicitudesPropias).toHaveLength(3);
    expect(resultado.detallesViajes).toEqual({
      v1: { id: 'v1', detalle: true },
      v2: { id: 'v2', detalle: true },
    });
    expect(resultado.solicitudesRecibidas).toEqual([
      { id: 'r-v1', viaje_id: 'v1', viajeResumen: 'Villa María → Córdoba' },
      { id: 'r-v2', viaje_id: 'v2', viajeResumen: 'Rosario → Santa Fe' },
    ]);
  });

  it('no consulta recursos de conductor cuando solo está habilitado pasajero', async () => {
    const servicios = crearServicios({
      obtenerRoles: jest.fn().mockResolvedValue(['pasajero']),
    });
    const resultado = await cargarDatosReservas(servicios);

    expect(servicios.obtenerMisViajes).not.toHaveBeenCalled();
    expect(servicios.obtenerSolicitudes).not.toHaveBeenCalled();
    expect(resultado.viajesPropios).toEqual([]);
    expect(resultado.solicitudesRecibidas).toEqual([]);
  });

  it('conserva los datos esenciales cuando fallan enriquecimientos parciales', async () => {
    const servicios = crearServicios({
      obtenerDetalleViaje: jest.fn().mockRejectedValue(new Error('sin detalle')),
      obtenerSolicitudes: jest.fn(async (viaje: Viaje) => {
        if (viaje.id === 'v1') throw new Error('no disponible');
        return [{ id: 'r-v2', viaje_id: 'v2' }];
      }),
    });
    const resultado = await cargarDatosReservas(servicios);

    expect(resultado.solicitudesPropias).toHaveLength(3);
    expect(resultado.detallesViajes).toEqual({});
    expect(resultado.solicitudesRecibidas).toEqual([
      { id: 'r-v2', viaje_id: 'v2', viajeResumen: 'Rosario → Santa Fe' },
    ]);
  });

  it('descarta filas nulas antes de enriquecer las reservas y solicitudes recibidas', async () => {
    const servicios = crearServicios({
      obtenerMisViajes: jest.fn().mockResolvedValue([
        null,
        { id: 'v1', origen: 'Villa María', destino: 'Córdoba' },
      ]),
      obtenerMisSolicitudes: jest.fn().mockResolvedValue([
        null,
        { id: 's1', viaje_id: 'v1' },
      ]),
      obtenerSolicitudes: jest.fn().mockResolvedValue([
        null,
        { id: 'r-v1', viaje_id: 'v1' },
      ]),
    });
    const resultado = await cargarDatosReservas(servicios);

    expect(resultado.viajesPropios).toHaveLength(1);
    expect(resultado.solicitudesPropias).toEqual([{ id: 's1', viaje_id: 'v1' }]);
    expect(resultado.solicitudesRecibidas).toEqual([
      { id: 'r-v1', viaje_id: 'v1', viajeResumen: 'Villa María → Córdoba' },
    ]);
  });

  it('propaga el fallo de roles y no inicia consultas con permisos desconocidos', async () => {
    const servicios = crearServicios({
      obtenerRoles: jest.fn().mockRejectedValue(new Error('sesión vencida')),
    });
    await expect(cargarDatosReservas(servicios)).rejects.toThrow('sesión vencida');
    expect(servicios.obtenerMisViajes).not.toHaveBeenCalled();
  });
});
