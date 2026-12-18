// Archivo: mobile/src/presentation/hooks/__tests__/useCalificacionesPendientes.test.ts
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useCalificacionesPendientes } from '../useCalificacionesPendientes';

function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => {
    resolver = resolve;
  });
  return { promesa, resolver };
}

describe('useCalificacionesPendientes', () => {
  it('no muestra ni restaura resultados de la cuenta anterior', async () => {
    const respuestaAnterior = diferida<never[]>();
    const pendienteAnterior = { viaje_id: 'viaje-a', usuario_id: 'persona-a' };
    const pendienteActual = { viaje_id: 'viaje-b', usuario_id: 'persona-b' };
    const obtenerAnterior = jest.fn(() => respuestaAnterior.promesa);
    const obtenerActual = jest.fn(async () => [pendienteActual] as never[]);
    const alertar = jest.fn();

    const { result, rerender } = renderHook(
      ({ usuarioId, obtenerPendientes }: {
        usuarioId: string | null;
        obtenerPendientes: () => Promise<never[]>;
      }) => useCalificacionesPendientes({
        usuarioId,
        obtenerPendientes,
        calificar: jest.fn(async () => undefined),
        alertar,
      }),
      {
        initialProps: {
          usuarioId: 'cuenta-a' as string | null,
          obtenerPendientes: obtenerAnterior,
        },
      },
    );

    expect(obtenerAnterior).toHaveBeenCalledTimes(1);
    expect(result.current.calificacionActual).toBeNull();

    rerender({ usuarioId: 'cuenta-b', obtenerPendientes: obtenerActual });
    expect(result.current.calificacionActual).toBeNull();

    await waitFor(() => {
      expect(result.current.calificacionActual?.viaje_id).toBe('viaje-b');
    });

    await act(async () => {
      respuestaAnterior.resolver([pendienteAnterior] as never[]);
      await respuestaAnterior.promesa;
    });

    expect(result.current.calificacionActual?.viaje_id).toBe('viaje-b');
    expect(alertar).not.toHaveBeenCalled();
  });

  it('una calificación iniciada en otra cuenta no altera la lista actual', async () => {
    const envio = diferida<void>();
    const pendienteAnterior = { viaje_id: 'viaje-a', usuario_id: 'persona-a' };
    const pendienteActual = { viaje_id: 'viaje-b', usuario_id: 'persona-b' };
    const obtenerAnterior = jest.fn(async () => [pendienteAnterior] as never[]);
    const obtenerActual = jest.fn(async () => [pendienteActual] as never[]);
    const alertar = jest.fn();

    const { result, rerender } = renderHook(
      ({ usuarioId, obtenerPendientes }: {
        usuarioId: string | null;
        obtenerPendientes: () => Promise<never[]>;
      }) => useCalificacionesPendientes({
        usuarioId,
        obtenerPendientes,
        calificar: jest.fn(() => envio.promesa),
        alertar,
      }),
      {
        initialProps: {
          usuarioId: 'cuenta-a' as string | null,
          obtenerPendientes: obtenerAnterior,
        },
      },
    );

    await waitFor(() => {
      expect(result.current.calificacionActual?.viaje_id).toBe('viaje-a');
    });

    let envioPendiente!: Promise<void>;
    act(() => {
      envioPendiente = result.current.enviarCalificacion(5, 'Buen viaje');
    });

    rerender({ usuarioId: 'cuenta-b', obtenerPendientes: obtenerActual });
    await waitFor(() => {
      expect(result.current.calificacionActual?.viaje_id).toBe('viaje-b');
    });

    await act(async () => {
      envio.resolver();
      await envioPendiente;
    });

    expect(result.current.calificacionActual?.viaje_id).toBe('viaje-b');
    expect(alertar).not.toHaveBeenCalled();
  });
});
