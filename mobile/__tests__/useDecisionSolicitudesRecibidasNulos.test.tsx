// Archivo: mobile/__tests__/useDecisionSolicitudesRecibidasNulos.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useDecisionSolicitudesRecibidas } from '../src/modules/reservas/presentation/hooks/useDecisionSolicitudesRecibidas';

interface Solicitud {
  id: string;
  estado: string;
}

describe('useDecisionSolicitudesRecibidas con datos incompletos', () => {
  it('ignora filas nulas antes de consultar su estado', async () => {
    const decidirSolicitudes = jest.fn().mockResolvedValue({ resultados: [{ ok: true }] });
    const opciones = {
      solicitudes: [
        null as unknown as Solicitud,
        { id: 'solicitud-1', estado: 'pendiente' },
      ],
      seleccionadas: ['solicitud-1'],
      decidirSolicitudes,
      estaMontada: () => true,
      cargar: jest.fn().mockResolvedValue(undefined),
      mostrarFeedback: jest.fn(),
      mostrarToast: jest.fn(),
    };
    const { result } = renderHook(() => useDecisionSolicitudesRecibidas(opciones));

    await act(async () => result.current.decidir('aceptar'));

    expect(decidirSolicitudes).toHaveBeenCalledWith(['solicitud-1'], 'aceptar');
  });
});
