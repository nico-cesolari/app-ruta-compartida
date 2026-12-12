// Archivo: mobile/__tests__/useEstadoActividadReservas.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useEstadoActividadReservas } from '../src/modules/reservas';

describe('useEstadoActividadReservas', () => {
  const originalRequestIdleCallback = globalThis.requestIdleCallback;
  const originalCancelIdleCallback = globalThis.cancelIdleCallback;

  afterEach(() => {
    globalThis.requestIdleCallback = originalRequestIdleCallback;
    globalThis.cancelIdleCallback = originalCancelIdleCallback;
    jest.useRealTimers();
  });

  it('mantiene el filtro inicial y permite cambiar la búsqueda', () => {
    const { result } = renderHook(() => useEstadoActividadReservas());

    expect(result.current.filtroActividad).toBe('proximas');
    act(() => result.current.setBusquedaActividad('Villa María'));

    expect(result.current.busquedaActividad).toBe('Villa María');
  });

  it('no desmonta la lista cuando se vuelve a seleccionar el filtro activo', () => {
    const { result } = renderHook(() => useEstadoActividadReservas());

    expect(result.current.filtroActividad).toBe('proximas');
    expect(result.current.montajeActividadesListo).toBe(true);
    act(() => result.current.cambiarFiltroActividad('proximas'));
    expect(result.current.montajeActividadesListo).toBe(true);
    expect(result.current.filtroActividad).toBe('proximas');
  });

  it('difiere el montaje de la lista al cambiar el filtro', () => {
    const tarea = jest.fn();
    globalThis.requestIdleCallback = jest.fn(callback => {
      tarea.mockImplementation(callback);
      return 17;
    });
    globalThis.cancelIdleCallback = jest.fn();

    const { result } = renderHook(() => useEstadoActividadReservas());
    act(() => result.current.cambiarFiltroActividad('pasadas'));

    expect(result.current.filtroActividad).toBe('pasadas');
    expect(result.current.montajeActividadesListo).toBe(false);
    expect(globalThis.requestIdleCallback).toHaveBeenCalledWith(expect.any(Function), { timeout: 250 });

    act(() => tarea());
    expect(result.current.montajeActividadesListo).toBe(true);
  });

  it('cancela la tarea de montaje anterior al cambiar nuevamente el filtro', () => {
    globalThis.requestIdleCallback = jest.fn(() => 21);
    globalThis.cancelIdleCallback = jest.fn();

    const { result } = renderHook(() => useEstadoActividadReservas());
    act(() => result.current.cambiarFiltroActividad('pasadas'));
    act(() => result.current.cambiarFiltroActividad('canceladas'));

    expect(globalThis.cancelIdleCallback).toHaveBeenCalledWith(21);
    expect(result.current.filtroActividad).toBe('canceladas');
  });
});
