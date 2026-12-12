// Archivo: mobile/__tests__/RideRepositoryCancelacion.test.ts
import { AppError } from '../src/core/errors/AppError';
import type { ViajeDto } from '../src/modules/viajes';
import {
  RideRepositoryImpl,
  type FuenteLecturaViajes,
} from '../src/modules/viajes/data/RideRepositoryImpl';

const viajeConEvento = {
  id: 'viaje-1',
  conductor_id: 'conductor-1',
  conductor_nombre: 'Ana',
  fecha_salida: '2026-12-01T09:00:00-03:00',
  origen_tipo: 'evento',
  origen: 'Festival',
  origen_evento_id: 'evento-1',
  destino_tipo: 'lugar',
  destino: 'Córdoba',
  asientos_totales: 4,
  asientos_disponibles: 3,
  precio_por_asiento: 5000,
  acepta_paquetes: false,
  estado: 'publicado',
} as unknown as ViajeDto;

describe('RideRepositoryImpl: cancelación', () => {
  it('propaga la señal a la búsqueda y a la consulta secundaria de eventos', async () => {
    const controlador = new AbortController();
    const buscarViajes = jest.fn().mockResolvedValue([viajeConEvento]);
    const obtenerEventos = jest.fn().mockImplementation(async () => {
      controlador.abort();
      throw new AppError('La consulta fue cancelada.', 'CANCELADO');
    });
    const fuente: FuenteLecturaViajes = { buscarViajes, obtenerEventos };
    const repositorio = new RideRepositoryImpl(fuente);

    await expect(repositorio.obtenerDisponibles({}, controlador.signal))
      .rejects.toMatchObject({ code: 'CANCELADO' });

    expect(buscarViajes).toHaveBeenCalledWith({}, controlador.signal);
    expect(obtenerEventos).toHaveBeenCalledWith(undefined, controlador.signal);
  });
});
