// Archivo: mobile/__tests__/GestionSolicitudesReservaUseCase.test.ts
import type { ReservaRepository } from '../src/modules/reservas';
import {
  CancelarSolicitudReservaUseCase,
  DecidirSolicitudesReservaUseCase,
  GuardarPuntoEncuentroReservaUseCase,
  GuardarPasajeroReservaUseCase,
  ModificarSolicitudReservaUseCase,
} from '../src/modules/reservas';

describe('Casos de uso de gestión de reservas', () => {
  it('rechaza una decisión sin solicitudes y no llama al repositorio', async () => {
    const decidir = jest.fn();
    const repo = { decidir } as unknown as ReservaRepository;
    const casoDeUso = new DecidirSolicitudesReservaUseCase(repo);

    expect(() => casoDeUso.ejecutar([], 'aceptar')).toThrow();
    expect(decidir).not.toHaveBeenCalled();
  });

  it('normaliza identificadores y delega una decisión masiva válida', async () => {
    const resultado = { resultados: [{ solicitudId: 'sol-1', ok: true }] };
    const decidir = jest.fn().mockResolvedValue(resultado);
    const repo = { decidir } as unknown as ReservaRepository;

    await expect(new DecidirSolicitudesReservaUseCase(repo).ejecutar([' sol-1 '], 'aceptar'))
      .resolves.toEqual(resultado);
    expect(decidir).toHaveBeenCalledWith(['sol-1'], 'aceptar');
  });

  it('rechaza cambios de asientos con cantidad inconsistente', async () => {
    const modificar = jest.fn();
    const repo = { modificar } as unknown as ReservaRepository;

    expect(() => new ModificarSolicitudReservaUseCase(repo).ejecutar('sol-1', {
      cantidadAsientos: 2,
      metodoPago: 'efectivo',
      asientosIds: ['A1'],
    })).toThrow();
    expect(modificar).not.toHaveBeenCalled();
  });

  it('no intenta cancelar una solicitud sin identificador', async () => {
    const cancelar = jest.fn();
    const repo = { cancelar } as unknown as ReservaRepository;

    expect(() => new CancelarSolicitudReservaUseCase(repo).ejecutar('  ')).toThrow();
    expect(cancelar).not.toHaveBeenCalled();
  });

  it('rechaza puntos de encuentro vacíos o demasiado genéricos', async () => {
    const guardarPuntoEncuentro = jest.fn();
    const repo = { guardarPuntoEncuentro } as unknown as ReservaRepository;

    expect(() => new GuardarPuntoEncuentroReservaUseCase(repo).ejecutar('sol-1', '  ')).toThrow();
    expect(guardarPuntoEncuentro).not.toHaveBeenCalled();
  });
  it('rechaza guardar pasajeros sin nombre y apellido completos', async () => {
    const guardarPasajero = jest.fn();
    const repo = { guardarPasajero } as unknown as ReservaRepository;

    expect(() => new GuardarPasajeroReservaUseCase(repo).ejecutar({
      nombre: 'A',
      apellido: '',
    })).toThrow();
    expect(guardarPasajero).not.toHaveBeenCalled();
  });

});
