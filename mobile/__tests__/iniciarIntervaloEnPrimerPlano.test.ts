// Archivo: mobile/__tests__/iniciarIntervaloEnPrimerPlano.test.ts
import { AppStateStatus } from 'react-native';
import { iniciarIntervaloEnPrimerPlano } from '../src/core/lifecycle/iniciarIntervaloEnPrimerPlano';

describe('iniciarIntervaloEnPrimerPlano', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('actualiza al iniciar y respeta la frecuencia configurada', async () => {
    const actualizar = jest.fn();
    const fuente = {
      currentState: 'active' as AppStateStatus,
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    };

    const detener = iniciarIntervaloEnPrimerPlano(actualizar, 30_000, fuente);
    await jest.advanceTimersByTimeAsync(0);
    expect(actualizar).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(30_000);
    expect(actualizar).toHaveBeenCalledTimes(2);

    detener();
    await jest.advanceTimersByTimeAsync(60_000);
    expect(actualizar).toHaveBeenCalledTimes(2);
  });

  it('pausa en segundo plano, reanuda al volver y libera la suscripción', async () => {
    const actualizar = jest.fn();
    const listeners: Array<(estado: AppStateStatus) => void> = [];
    const remove = jest.fn();
    const fuente = {
      currentState: 'active' as AppStateStatus,
      addEventListener: (_tipo: 'change', listener: (estado: AppStateStatus) => void) => {
        listeners.push(listener);
        return { remove };
      },
    };

    const detener = iniciarIntervaloEnPrimerPlano(actualizar, 45_000, fuente);
    await jest.advanceTimersByTimeAsync(0);
    expect(actualizar).toHaveBeenCalledTimes(1);

    const notificarCambio = listeners[0];
    expect(notificarCambio).toBeDefined();
    notificarCambio?.('background');
    await jest.advanceTimersByTimeAsync(90_000);
    expect(actualizar).toHaveBeenCalledTimes(1);

    notificarCambio?.('active');
    await jest.advanceTimersByTimeAsync(0);
    expect(actualizar).toHaveBeenCalledTimes(2);

    detener();
    expect(remove).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(90_000);
    expect(actualizar).toHaveBeenCalledTimes(2);
  });

  it('no permite una frecuencia nula o negativa', () => {
    expect(() => iniciarIntervaloEnPrimerPlano(() => undefined, 0)).toThrow(
      'El intervalo debe ser un número positivo.',
    );
  });
});
