// Archivo: mobile/__tests__/useServiciosChat.test.tsx
import { renderHook } from '@testing-library/react-native';
import { container } from '../src/di/container';
import { useServiciosChat } from '../src/presentation/hooks/useServiciosChat';

jest.mock('../src/di/container', () => ({
  container: {
    obtenerConversacionesChat: { ejecutar: jest.fn() },
    reservas: {
      obtenerMisSolicitudes: jest.fn().mockResolvedValue([]),
      obtenerSolicitudes: jest.fn().mockResolvedValue([]),
    },
    viajesApi: {},
  },
}));

describe('useServiciosChat', () => {
  it('consulta las solicitudes desde el módulo de reservas', async () => {
    const { result } = renderHook(() => useServiciosChat());

    await result.current.obtenerMisSolicitudes();
    await result.current.obtenerSolicitudes('viaje-123');

    expect(container.reservas.obtenerMisSolicitudes).toHaveBeenCalledTimes(1);
    expect(container.reservas.obtenerSolicitudes).toHaveBeenCalledWith('viaje-123');
  });
});
