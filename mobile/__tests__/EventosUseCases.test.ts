// Archivo: mobile/__tests__/EventosUseCases.test.ts
import { ListarEventosUseCase } from '../src/modules/eventos/application/ListarEventos';
import { ObtenerDetalleEventoUseCase } from '../src/modules/eventos/application/ObtenerDetalleEvento';
import type { Evento, DetalleEvento } from '../src/modules/eventos/domain/Evento';
import type { EventoRepository } from '../src/modules/eventos/domain/EventoRepository';

const evento: Evento = {
  id: 'evento-1',
  nombre: 'Festival de música',
  ubicacion: 'Villa María',
  fechaInicio: '2026-11-15',
  descripcion: 'Encuentro musical',
};

function crearRepositorio(): jest.Mocked<EventoRepository> {
  return {
    listar: jest.fn().mockResolvedValue([evento]),
    obtenerDetalle: jest.fn().mockResolvedValue({ evento, viajes: [] } satisfies DetalleEvento),
    crear: jest.fn().mockResolvedValue(evento),
  };
}

describe('casos de uso de Eventos', () => {
  it('normaliza la búsqueda antes de consultar', async () => {
    const repo = crearRepositorio();
    await expect(new ListarEventosUseCase(repo).ejecutar('  música  ')).resolves.toEqual([evento]);
    expect(repo.listar).toHaveBeenCalledWith('música');
  });

  it('rechaza un identificador vacío antes de consultar el repositorio', async () => {
    const repo = crearRepositorio();
    await expect(new ObtenerDetalleEventoUseCase(repo).ejecutar('  ')).rejects.toThrow('El evento no es válido.');
    expect(repo.obtenerDetalle).not.toHaveBeenCalled();
  });

});
