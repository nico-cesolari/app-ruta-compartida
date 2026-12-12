// Archivo: mobile/__tests__/useSeleccionSolicitudesRecibidas.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useSeleccionSolicitudesRecibidas } from '../src/modules/reservas';

describe('useSeleccionSolicitudesRecibidas', () => {
  it('alterna la selección individual', () => {
    const { result } = renderHook(() => useSeleccionSolicitudesRecibidas({
      filtro: 'pendientes',
      cambiarFiltro: jest.fn(),
    }));

    act(() => result.current.cambiarSeleccion('solicitud-1'));
    expect(result.current.seleccionadas).toEqual(['solicitud-1']);
    act(() => result.current.cambiarSeleccion('solicitud-1'));
    expect(result.current.seleccionadas).toEqual([]);
  });

  it('limpia selección y actualiza el filtro al cambiar de categoría', () => {
    const cambiarFiltro = jest.fn();
    const { result } = renderHook(() => useSeleccionSolicitudesRecibidas({
      filtro: 'pendientes',
      cambiarFiltro,
    }));

    act(() => result.current.cambiarSeleccion('solicitud-1'));
    act(() => result.current.elegirFiltroSolicitudes('confirmadas'));

    expect(cambiarFiltro).toHaveBeenCalledWith('confirmadas');
    expect(result.current.seleccionadas).toEqual([]);
  });

  it('selecciona y deselecciona el conjunto visible sin duplicados', () => {
    const { result } = renderHook(() => useSeleccionSolicitudesRecibidas({
      filtro: 'pendientes',
      cambiarFiltro: jest.fn(),
    }));

    act(() => result.current.alternarSeleccionMasiva(['a', 'b', 'a']));
    expect(result.current.seleccionadas).toEqual(['a', 'b']);
    act(() => result.current.alternarSeleccionMasiva(['a', 'b']));
    expect(result.current.seleccionadas).toEqual([]);
  });

  it('descarta selecciones cuando las solicitudes dejan de estar disponibles', () => {
    const { result } = renderHook(() => useSeleccionSolicitudesRecibidas({
      filtro: 'pendientes',
      cambiarFiltro: jest.fn(),
    }));

    act(() => result.current.cambiarSeleccion(' solicitud-1 '));
    act(() => result.current.cambiarSeleccion('solicitud-2'));
    act(() => result.current.sincronizarSeleccion(['solicitud-2', 'solicitud-3']));

    expect(result.current.seleccionadas).toEqual(['solicitud-2']);
  });

  it('ignora IDs vacíos y duplicados en selección masiva', () => {
    const { result } = renderHook(() => useSeleccionSolicitudesRecibidas({
      filtro: 'pendientes',
      cambiarFiltro: jest.fn(),
    }));

    act(() => result.current.alternarSeleccionMasiva(['a', ' ', 'a', ' b ']));
    expect(result.current.seleccionadas).toEqual(['a', 'b']);
  });

  it('emite feedback háptico en interacciones de selección', () => {
    const alSeleccionar = jest.fn();
    const { result } = renderHook(() => useSeleccionSolicitudesRecibidas({
      filtro: 'pendientes',
      cambiarFiltro: jest.fn(),
      alSeleccionar,
    }));

    act(() => result.current.cambiarSeleccion('a'));
    act(() => result.current.elegirFiltroSolicitudes('cerradas'));
    act(() => result.current.alternarSeleccionMasiva(['b']));

    expect(alSeleccionar).toHaveBeenCalledTimes(3);
  });
});
