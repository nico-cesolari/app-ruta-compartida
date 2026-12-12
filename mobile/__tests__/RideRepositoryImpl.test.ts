// Archivo: mobile/__tests__/RideRepositoryImpl.test.ts
/**
 * Verifica que el repositorio convierta viajes sin realizar consultas secundarias.
 */
import type { ViajeDto } from '../src/data/datasources/ViajesApi';
import {
  RideRepositoryImpl,
  type FuenteLecturaViajes,
} from '../src/data/repositories/RideRepositoryImpl';

const dto: ViajeDto = {
  id: 'viaje-demo',
  conductor_id: 'conductora-1',
  conductor_nombre: 'Ana',
  fecha_salida: '2026-11-02T10:00:00-03:00',
  fecha_salida_local: '2026-11-02',
  origen_tipo: 'evento',
  origen: 'Fiesta Nacional del Trigo',
  origen_evento_id: 'evento-1',
  origen_evento_ubicacion: 'Leones, Córdoba',
  origen_evento_icono: 'wheat',
  destino_tipo: 'lugar',
  destino: 'Villa María, Córdoba',
  asientos_totales: 4,
  asientos_disponibles: 3,
  precio_por_asiento: 3500,
  descripcion: 'Viaje de muestra',
  acepta_paquetes: false,
  estado: 'publicado',
};

describe('RideRepositoryImpl', () => {
  it('mapea los metadatos del evento incluidos en la misma respuesta del viaje', async () => {
    const buscarViajes = jest.fn(async () => [dto]);
    const fuente: FuenteLecturaViajes = { buscarViajes };
    const repositorio = new RideRepositoryImpl(fuente);

    const viajes = await repositorio.obtenerDisponibles({ destino: 'Villa María' });

    expect(viajes).toHaveLength(1);
    expect(viajes[0].id).toBe('viaje-demo');
    expect(viajes[0].origenEventoNombre).toBe('Fiesta Nacional del Trigo');
    expect(viajes[0].origenEventoUbicacion).toBe('Leones, Córdoba');
    expect(viajes[0].origenEventoIcono).toBe('wheat');
    expect(buscarViajes).toHaveBeenCalledTimes(1);
    expect(buscarViajes).toHaveBeenCalledWith({ destino: 'Villa María' });
  });

  it('conserva el cursor y transforma los viajes de una página adicional', async () => {
    const buscarViajes = jest.fn(async () => []);
    const buscarViajesPagina = jest.fn(async () => ({
      viajes: [dto],
      siguienteCursor: 'cursor-pagina-3',
    }));
    const repositorio = new RideRepositoryImpl({ buscarViajes, buscarViajesPagina });

    const pagina = await repositorio.obtenerDisponiblesPagina(
      { destino: 'Villa María' },
      'cursor-pagina-2',
      30,
    );

    expect(pagina.viajes.map(viaje => viaje.id)).toEqual(['viaje-demo']);
    expect(pagina.viajes[0].origenEventoUbicacion).toBe('Leones, Córdoba');
    expect(pagina.siguienteCursor).toBe('cursor-pagina-3');
    expect(buscarViajesPagina).toHaveBeenCalledWith(
      { destino: 'Villa María' }, 'cursor-pagina-2', 30,
    );
    expect(buscarViajes).not.toHaveBeenCalled();
  });

  it('mapea rutas sin evento sin requerir llamadas adicionales', async () => {
    const viajeSinEvento: ViajeDto = {
      ...dto,
      origen_tipo: 'lugar',
      origen_evento_id: null,
      origen_evento_ubicacion: null,
      origen: 'Leones, Córdoba',
    };
    const buscarViajes = jest.fn(async () => [viajeSinEvento]);
    const repositorio = new RideRepositoryImpl({ buscarViajes });

    const viajes = await repositorio.obtenerDisponibles();

    expect(viajes).toHaveLength(1);
    expect(viajes[0].origen).toBe('Leones, Córdoba');
    expect(buscarViajes).toHaveBeenCalledTimes(1);
  });
});
