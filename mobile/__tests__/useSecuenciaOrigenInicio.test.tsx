// Archivo: mobile/__tests__/useSecuenciaOrigenInicio.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { Animated } from 'react-native';
import { useSecuenciaOrigenInicio } from '../src/presentation/hooks/useSecuenciaOrigenInicio';

function valorAnimado(): Animated.Value {
  return { setValue: jest.fn() } as unknown as Animated.Value;
}

function preparar({
  destinoSeleccionado = null,
  reducirMovimiento = false,
}: {
  destinoSeleccionado?: unknown;
  reducirMovimiento?: boolean | null;
} = {}) {
  const progresoConfirmacionOrigen = valorAnimado();
  const progresoDestinoActivado = valorAnimado();
  const animarConfirmacionOrigen = jest.fn();
  const setOrigenConfirmadoAnimado = jest.fn();
  const setErrorUbicacion = jest.fn();
  const setLocalidadEditando = jest.fn();
  const hook = renderHook(() => useSecuenciaOrigenInicio({
    destinoSeleccionado,
    reducirMovimiento,
    progresoConfirmacionOrigen,
    progresoDestinoActivado,
    animarConfirmacionOrigen,
    setOrigenConfirmadoAnimado,
    setErrorUbicacion,
    setLocalidadEditando,
  }));
  return {
    ...hook,
    progresoConfirmacionOrigen,
    progresoDestinoActivado,
    animarConfirmacionOrigen,
    setOrigenConfirmadoAnimado,
    setErrorUbicacion,
    setLocalidadEditando,
  };
}

describe('useSecuenciaOrigenInicio', () => {
  afterEach(() => jest.useRealTimers());

  it('abre destino inmediatamente cuando el dispositivo reduce movimiento', () => {
    const { result, setLocalidadEditando, setErrorUbicacion } = preparar({
      reducirMovimiento: true,
    });

    act(() => result.current.iniciarFlujoOrigen());

    expect(setErrorUbicacion).toHaveBeenCalledWith(null);
    expect(setLocalidadEditando).toHaveBeenCalledWith('destino');
    expect(result.current.secuenciaOrigenActiva).toBe(false);
    expect(result.current.secuenciaOrigenRef.current).toBe(false);
  });

  it('mantiene la secuencia y abre el destino después de las transiciones', () => {
    jest.useFakeTimers();
    const {
      result,
      animarConfirmacionOrigen,
      setLocalidadEditando,
      setSecuenciaOrigenActiva,
    } = preparar({ reducirMovimiento: false });

    act(() => result.current.iniciarFlujoOrigen());

    expect(result.current.secuenciaOrigenActiva).toBe(true);
    expect(setSecuenciaOrigenActiva).toHaveBeenCalledWith(true);
    expect(setLocalidadEditando).not.toHaveBeenCalledWith('destino');

    act(() => { jest.advanceTimersByTime(250); });
    expect(setLocalidadEditando).toHaveBeenCalledWith(null);
    expect(animarConfirmacionOrigen).toHaveBeenCalledTimes(1);

    act(() => { jest.advanceTimersByTime(450); });
    expect(setLocalidadEditando).toHaveBeenCalledWith('destino');

    act(() => { jest.advanceTimersByTime(400); });
    expect(result.current.secuenciaOrigenActiva).toBe(false);
    expect(result.current.secuenciaOrigenRef.current).toBe(false);
  });

  it('permite omitir la secuencia y evita dejar temporizadores pendientes', () => {
    jest.useFakeTimers();
    const { result, setLocalidadEditando } = preparar({ reducirMovimiento: false });

    act(() => result.current.iniciarFlujoOrigen());
    act(() => result.current.saltarSecuenciaOrigen());

    expect(result.current.secuenciaOrigenActiva).toBe(false);
    expect(result.current.secuenciaOrigenRef.current).toBe(false);
    expect(setLocalidadEditando).toHaveBeenLastCalledWith('destino');

    act(() => { jest.advanceTimersByTime(1200); });
    expect(setLocalidadEditando).toHaveBeenCalledTimes(1);
  });
});
