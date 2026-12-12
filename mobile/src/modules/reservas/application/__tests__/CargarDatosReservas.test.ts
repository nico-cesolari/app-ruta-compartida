// Archivo: mobile/src/modules/reservas/application/__tests__/CargarDatosReservas.test.ts
import { cargarDatosReservas } from '../CargarDatosReservas';

describe('cargarDatosReservas', () => {
  it('consulta todos los detalles de viajes en un solo lote', async () => {
    const viajes = {
      'viaje-1': { id: 'viaje-1', origen: 'Leones', destino: 'Villa María' },
      'viaje-2': { id: 'viaje-2', origen: 'Leones', destino: 'Córdoba' },
    };
    const servicios = {
      obtenerRoles: jest.fn().mockResolvedValue(['pasajero']),
      esConductor: jest.fn().mockReturnValue(false),
      esPasajero: jest.fn().mockReturnValue(true),
      obtenerMisViajes: jest.fn().mockResolvedValue([]),
      obtenerMisSolicitudes: jest.fn().mockResolvedValue([
        { id: 'reserva-1', viaje_id: 'viaje-1' },
        { id: 'reserva-2', viaje_id: 'viaje-2' },
        { id: 'reserva-3', viaje_id: 'viaje-1' },
      ]),
      obtenerDetalleViaje: jest.fn(),
      obtenerDetallesViajes: jest.fn().mockResolvedValue(viajes),
      obtenerSolicitudes: jest.fn().mockResolvedValue([]),
      resumenViaje: jest.fn().mockReturnValue('Leones → destino'),
    };

    const resultado = await cargarDatosReservas(servicios);

    expect(servicios.obtenerDetallesViajes).toHaveBeenCalledTimes(1);
    expect(servicios.obtenerDetallesViajes).toHaveBeenCalledWith(['viaje-1', 'viaje-2']);
    expect(servicios.obtenerDetalleViaje).not.toHaveBeenCalled();
    expect(resultado.detallesViajes).toEqual(viajes);
    expect(resultado.solicitudesPropias).toHaveLength(3);
  });

  it('limita consultas simultáneas de solicitudes recibidas y conserva el orden', async () => {
    const viajes = Array.from({ length: 11 }, (_, indice) => ({
      id: `viaje-${indice + 1}`,
      origen: "Villa María",
      destino: `Destino ${indice + 1}`,
    }));
    let activas = 0;
    let maximasActivas = 0;
    const servicios = {
      obtenerRoles: jest.fn().mockResolvedValue(['conductor']),
      esConductor: jest.fn().mockReturnValue(true),
      esPasajero: jest.fn().mockReturnValue(false),
      obtenerMisViajes: jest.fn().mockResolvedValue(viajes),
      obtenerMisSolicitudes: jest.fn().mockResolvedValue([]),
      obtenerDetalleViaje: jest.fn(),
      obtenerDetallesViajes: jest.fn(),
      obtenerSolicitudes: jest.fn(async (viaje: typeof viajes[number]) => {
        activas += 1;
        maximasActivas = Math.max(maximasActivas, activas);
        await new Promise(resolve => setTimeout(resolve, 2));
        activas -= 1;
        return [{ id: `solicitud-${viaje.id}`, viaje_id: viaje.id }];
      }),
      resumenViaje: jest.fn((viaje: typeof viajes[number]) => `${viaje.origen} → ${viaje.destino}`),
    };

    const resultado = await cargarDatosReservas(servicios);

    expect(maximasActivas).toBeLessThanOrEqual(4);
    expect(maximasActivas).toBeGreaterThan(1);
    expect(resultado.solicitudesRecibidas).toHaveLength(viajes.length);
    expect(resultado.solicitudesRecibidas.map(solicitud => solicitud.viaje_id))
      .toEqual(viajes.map(viaje => viaje.id));
  });

  it('consulta solicitudes recibidas del conductor en una sola llamada y limita relaciones ajenas', async () => {
    const viajes = [
      { id: 'viaje-1', origen: 'Leones', destino: 'Villa María' },
      { id: 'viaje-2', origen: 'Leones', destino: 'Córdoba' },
    ];
    const servicios = {
      obtenerRoles: jest.fn().mockResolvedValue(['conductor']),
      esConductor: jest.fn().mockReturnValue(true),
      esPasajero: jest.fn().mockReturnValue(false),
      obtenerMisViajes: jest.fn().mockResolvedValue(viajes),
      obtenerMisSolicitudes: jest.fn().mockResolvedValue([]),
      obtenerDetalleViaje: jest.fn(),
      obtenerDetallesViajes: jest.fn(),
      obtenerSolicitudes: jest.fn(),
      obtenerSolicitudesRecibidas: jest.fn().mockResolvedValue([
        { id: 'solicitud-2', viaje_id: 'viaje-2' },
        { id: 'solicitud-1', viaje_id: 'viaje-1' },
        { id: 'solicitud-ajena', viaje_id: 'otro-conductor' },
      ]),
      resumenViaje: jest.fn((viaje: typeof viajes[number]) => `${viaje.origen} → ${viaje.destino}`),
    };

    const resultado = await cargarDatosReservas(servicios);

    expect(servicios.obtenerSolicitudesRecibidas).toHaveBeenCalledTimes(1);
    expect(servicios.obtenerSolicitudes).not.toHaveBeenCalled();
    expect(resultado.solicitudesRecibidas.map(solicitud => solicitud.id))
      .toEqual(['solicitud-2', 'solicitud-1']);
    expect(resultado.solicitudesRecibidas[0].viajeResumen).toBe('Leones → Córdoba');
  });

  it('limita también el fallback de consulta de detalles', async () => {
    const ids = Array.from({ length: 9 }, (_, indice) => `viaje-${indice + 1}`);
    let activas = 0;
    let maximasActivas = 0;
    const servicios = {
      obtenerRoles: jest.fn().mockResolvedValue(['pasajero']),
      esConductor: jest.fn().mockReturnValue(false),
      esPasajero: jest.fn().mockReturnValue(true),
      obtenerMisViajes: jest.fn().mockResolvedValue([]),
      obtenerMisSolicitudes: jest.fn().mockResolvedValue(ids.map(id => ({ id: `reserva-${id}`, viaje_id: id }))),
      obtenerDetalleViaje: jest.fn(async (viajeId: string) => {
        activas += 1;
        maximasActivas = Math.max(maximasActivas, activas);
        await new Promise(resolve => setTimeout(resolve, 2));
        activas -= 1;
        return { id: viajeId };
      }),
      obtenerSolicitudes: jest.fn().mockResolvedValue([]),
      resumenViaje: jest.fn().mockReturnValue(''),
    };

    const resultado = await cargarDatosReservas(servicios);

    expect(maximasActivas).toBeLessThanOrEqual(4);
    expect(resultado.detallesViajes).toEqual(
      Object.fromEntries(ids.map(id => [id, { id }])),
    );
  });

  it('no realiza la consulta batch cuando no hay solicitudes propias', async () => {
    const servicios = {
      obtenerRoles: jest.fn().mockResolvedValue(['pasajero']),
      esConductor: jest.fn().mockReturnValue(false),
      esPasajero: jest.fn().mockReturnValue(true),
      obtenerMisViajes: jest.fn().mockResolvedValue([]),
      obtenerMisSolicitudes: jest.fn().mockResolvedValue([]),
      obtenerDetalleViaje: jest.fn(),
      obtenerDetallesViajes: jest.fn(),
      obtenerSolicitudes: jest.fn().mockResolvedValue([]),
      resumenViaje: jest.fn().mockReturnValue(''),
    };

    const resultado = await cargarDatosReservas(servicios);

    expect(servicios.obtenerDetallesViajes).not.toHaveBeenCalled();
    expect(resultado.detallesViajes).toEqual({});
  });
});
