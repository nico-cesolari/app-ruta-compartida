// Archivo: mobile/__tests__/useScrollReservas.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import type { FlatList } from 'react-native';
import { useScrollReservas } from '../src/modules/reservas';

type ResultadoScroll = ReturnType<typeof useScrollReservas<{ id: string }>>;

describe('useScrollReservas', () => {
  it('vuelve al inicio cuando recibe una nueva solicitud de navegación', () => {
    const { result, rerender } = renderHook<ResultadoScroll, { solicitud: number }>(
      ({ solicitud }) => useScrollReservas<{ id: string }>({ solicitudVolverArriba: solicitud }),
      { initialProps: { solicitud: 0 } },
    );
    const scrollToOffset = jest.fn();
    result.current.scrollReservasRef.current = { scrollToOffset } as unknown as FlatList<{ id: string }>;

    rerender({ solicitud: 1 });

    expect(scrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: true });
  });

  it('registra las dimensiones del contenedor para la transición de entrada', () => {
    const { result } = renderHook(() => useScrollReservas({ solicitudVolverArriba: 0 }));

    act(() => result.current.registrarDimensionesRaiz({
      nativeEvent: { layout: { width: 390, height: 844, x: 0, y: 0 } },
    } as never));

    expect(result.current.dimensionesRaiz).toEqual({ width: 390, height: 844 });
  });

  it('no intenta desplazar la lista si todavía no se montó', () => {
    const { rerender } = renderHook<ReturnType<typeof useScrollReservas>, { solicitud: number }>(
      ({ solicitud }) => useScrollReservas({ solicitudVolverArriba: solicitud }),
      { initialProps: { solicitud: 0 } },
    );

    expect(() => rerender({ solicitud: 1 })).not.toThrow();
  });
});
