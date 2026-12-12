// Archivo: mobile/src/presentation/hooks/__tests__/useDetallesAdicionalesPublicacion.test.ts
import { act, renderHook } from '@testing-library/react-native';
import { useDetallesAdicionalesPublicacion } from '../useDetallesAdicionalesPublicacion';

describe('useDetallesAdicionalesPublicacion', () => {
  it('normaliza espacios y tildes para impedir paradas duplicadas', () => {
    const mostrarAviso = jest.fn();
    const { result } = renderHook(() => useDetallesAdicionalesPublicacion(mostrarAviso));

    act(() => result.current.setNuevaParada('  Villa   María  '));
    act(() => result.current.agregarParada());
    expect(result.current.paradasViaje).toEqual(['Villa María']);

    act(() => result.current.setNuevaParada('villa maria'));
    act(() => result.current.agregarParada());
    expect(result.current.paradasViaje).toEqual(['Villa María']);
    expect(mostrarAviso).toHaveBeenCalledWith(
      'Parada repetida',
      'Esa parada ya está en la lista.',
    );
  });

  it('limita el recorrido a veinte paradas y valida índices de eliminación', () => {
    const mostrarAviso = jest.fn();
    const { result } = renderHook(() => useDetallesAdicionalesPublicacion(mostrarAviso));

    for (let indice = 0; indice < 20; indice += 1) {
      act(() => result.current.setNuevaParada(`Parada ${indice + 1}`));
      act(() => result.current.agregarParada());
    }
    expect(result.current.paradasViaje).toHaveLength(20);

    act(() => result.current.setNuevaParada('Parada extra'));
    act(() => result.current.agregarParada());
    act(() => {
      result.current.eliminarParada(-1);
      result.current.eliminarParada(20);
    });
    expect(result.current.paradasViaje).toHaveLength(20);
    expect(mostrarAviso).toHaveBeenCalledWith(
      'Límite de paradas',
      'Podés agregar hasta 20 paradas al viaje.',
    );
  });
});
