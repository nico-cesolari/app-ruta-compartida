// Archivo: mobile/__tests__/useCalificacionesPendientes.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { CalificacionPendienteDto } from '../src/data/datasources/ViajesApi';
import { useCalificacionesPendientes } from '../src/presentation/hooks/useCalificacionesPendientes';

const pendiente = {
  viaje_id: 'viaje-1',
  usuario_id: 'usuario-1',
  nombre: 'Ana',
} as CalificacionPendienteDto;

function crearOpciones(overrides: Partial<Parameters<typeof useCalificacionesPendientes>[0]> = {}) {
  return {
    usuarioId: 'usuario-1',
    obtenerPendientes: jest.fn().mockResolvedValue([pendiente]),
    calificar: jest.fn().mockResolvedValue(undefined),
    alertar: jest.fn(),
    ...overrides,
  };
}

describe('useCalificacionesPendientes', () => {
  it('carga la calificación pendiente y permite omitirla', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useCalificacionesPendientes(opciones));

    await waitFor(() => expect(result.current.calificacionActual).toEqual(pendiente));
    act(() => result.current.omitirCalificacionActual());
    expect(result.current.calificacionActual).toBeNull();
  });

  it('envía la calificación y retira el pendiente', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useCalificacionesPendientes(opciones));

    await waitFor(() => expect(result.current.calificacionActual).toEqual(pendiente));
    await act(async () => result.current.enviarCalificacion(5, 'Buen viaje'));

    expect(opciones.calificar).toHaveBeenCalledWith('viaje-1', 'usuario-1', 5, 'Buen viaje');
    expect(result.current.calificacionActual).toBeNull();
    expect(result.current.enviandoCalificacion).toBe(false);
  });

  it('muestra un error localizado si falla el envío', async () => {
    const opciones = crearOpciones({
      calificar: jest.fn().mockRejectedValue(new Error('Sin conexión')),
    });
    const { result } = renderHook(() => useCalificacionesPendientes(opciones));

    await waitFor(() => expect(result.current.calificacionActual).toEqual(pendiente));
    await act(async () => result.current.enviarCalificacion(4, ''));

    expect(opciones.alertar).toHaveBeenCalledWith('No se pudo enviar', 'Sin conexión');
    expect(result.current.calificacionActual).toEqual(pendiente);
  });

  it('no muestra errores ni actualiza estado si se desmonta durante el envío', async () => {
    let liberar: (() => void) | undefined;
    const envio = new Promise<void>(resolve => { liberar = resolve; });
    const opciones = crearOpciones({ calificar: jest.fn().mockReturnValue(envio) });
    const { result, unmount } = renderHook(() => useCalificacionesPendientes(opciones));

    await waitFor(() => expect(result.current.calificacionActual).toEqual(pendiente));
    let operacion!: Promise<void>;
    act(() => { operacion = result.current.enviarCalificacion(5, ''); });
    unmount();
    await act(async () => { liberar?.(); await operacion; });

    expect(opciones.alertar).not.toHaveBeenCalled();
  });
});
