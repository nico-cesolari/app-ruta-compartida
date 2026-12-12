// Archivo: mobile/__tests__/useServiciosInicio.test.ts
import { renderHook } from '@testing-library/react-native';
import { container } from '../src/di/container';
import { useServiciosInicio } from '../src/presentation/hooks/useServiciosInicio';

jest.mock('../src/di/container', () => ({
  container: {
    reservas: {
      solicitar: {
        ejecutar: jest.fn(),
      },
    },
    viajesApi: {
      obtenerResumenNotificaciones: jest.fn(),
    },
  },
}));

describe('useServiciosInicio', () => {
  it('preserva la clave de idempotencia al delegar la creación de una reserva', async () => {
    const ejecutar = container.reservas.solicitar.ejecutar as jest.Mock;
    ejecutar.mockResolvedValue({ id: 'solicitud-1' });
    const { result } = renderHook(() => useServiciosInicio());
    const datos = { viajeId: 'viaje-1' } as Parameters<typeof result.current.solicitarReserva>[0];
    const clave = 'reserva-reintento-0001';

    await result.current.solicitarReserva(datos, clave);

    expect(ejecutar).toHaveBeenCalledTimes(1);
    expect(ejecutar).toHaveBeenCalledWith(datos, clave);
  });

  it('obtiene el contador sin descargar la bandeja completa', async () => {
    const obtenerResumen = container.viajesApi.obtenerResumenNotificaciones as jest.Mock;
    obtenerResumen.mockResolvedValue({ no_leidas: 3 });
    const { result } = renderHook(() => useServiciosInicio());

    await expect(result.current.obtenerNotificaciones()).resolves.toEqual({ no_leidas: 3 });
    expect(obtenerResumen).toHaveBeenCalledTimes(1);
  });
});
