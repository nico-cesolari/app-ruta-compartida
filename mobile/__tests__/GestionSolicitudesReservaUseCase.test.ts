// Archivo: mobile/__tests__/GestionSolicitudesReservaUseCase.test.ts
import type { ReservaRepository } from '../src/modules/reservas';
import {
  DecidirSolicitudesReservaUseCase,
} from '../src/modules/reservas';

describe('Casos de uso de gestión de reservas', () => {
  it('delega una decisión masiva sin validar en el cliente', async () => {
    const resultado = { resultados: [{ solicitudId: 'sol-1', ok: true }] };
    const decidir = jest.fn().mockResolvedValue(resultado);
    const repo = { decidir } as unknown as ReservaRepository;

    await expect(new DecidirSolicitudesReservaUseCase(repo).ejecutar(['sol-1'], 'aceptar'))
      .resolves.toEqual(resultado);
    expect(decidir).toHaveBeenCalledWith(['sol-1'], 'aceptar');
  });

});
