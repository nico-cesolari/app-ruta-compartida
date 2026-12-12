// Archivo: mobile/__tests__/usePreferenciaMovimientoReducido.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { usePreferenciaMovimientoReducido } from '../src/presentation/hooks/usePreferenciaMovimientoReducido';

describe('usePreferenciaMovimientoReducido', () => {
  afterEach(() => jest.restoreAllMocks());

  it('lee la preferencia inicial del sistema', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove: jest.fn() } as never);
    const { result } = renderHook(() => usePreferenciaMovimientoReducido());

    await act(async () => { await Promise.resolve(); });
    expect(result.current).toBe(true);
  });

  it('usa false como fallback si no puede consultar la preferencia', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockRejectedValue(new Error('No disponible'));
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove: jest.fn() } as never);
    const { result } = renderHook(() => usePreferenciaMovimientoReducido());

    await act(async () => { await Promise.resolve(); });
    expect(result.current).toBe(false);
  });

  it('retira la suscripción al desmontarse', () => {
    const remove = jest.fn();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove } as never);
    const { unmount } = renderHook(() => usePreferenciaMovimientoReducido());

    unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });
  it('no pisa un cambio de accesibilidad más reciente con la lectura inicial', async () => {
    let resolver: ((valor: boolean) => void) | undefined;
    let emitirCambio: ((valor: boolean) => void) | undefined;
    const lecturaInicial = new Promise<boolean>(resolve => { resolver = resolve; });
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockReturnValue(lecturaInicial);
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_evento, listener) => {
      emitirCambio = listener;
      return { remove: jest.fn() } as never;
    });
    const { result } = renderHook(() => usePreferenciaMovimientoReducido());

    act(() => emitirCambio?.(true));
    await act(async () => { resolver?.(false); await lecturaInicial; });

    expect(result.current).toBe(true);
  });

});
