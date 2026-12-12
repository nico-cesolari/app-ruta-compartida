// Archivo: mobile/__tests__/usePuntoEncuentroReservaNulo.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { usePuntoEncuentroReserva } from '../src/modules/reservas/presentation/hooks/usePuntoEncuentroReserva';
import type { SolicitudDto } from '../src/modules/reservas';

describe('usePuntoEncuentroReserva con datos incompletos', () => {
  it('ignora una solicitud nula sin intentar leer su estado', async () => {
    const guardarEnServidor = jest.fn();
    const opciones = {
      solicitudesEnProcesoRef: { current: new Set<string>() },
      estaMontada: () => true,
      guardarEnServidor,
      actualizarSolicitudes: jest.fn(),
      mostrarFeedback: jest.fn(),
      mostrarToast: jest.fn(),
    };
    const { result } = renderHook(() => usePuntoEncuentroReserva(opciones));

    await act(async () => {
      await result.current.guardarPuntoEncuentro(null as unknown as SolicitudDto);
    });

    expect(guardarEnServidor).not.toHaveBeenCalled();
  });
});
