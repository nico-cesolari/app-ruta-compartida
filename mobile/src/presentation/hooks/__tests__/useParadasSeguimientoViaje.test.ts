// Archivo: mobile/src/presentation/hooks/__tests__/useParadasSeguimientoViaje.test.ts
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: 'success' },
}));

import { act, renderHook } from '@testing-library/react-native';
import { useParadasSeguimientoViaje } from '../useParadasSeguimientoViaje';

function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => {
    resolver = resolve;
  });
  return { promesa, resolver };
}

describe('useParadasSeguimientoViaje', () => {
  it('no aplica una edición tardía al cambiar a otro viaje', async () => {
    const respuesta = diferida<never>();
    const agregarParadaViaje = jest.fn(() => respuesta.promesa);
    const servicios = {
      obtenerParadasViaje: jest.fn(async () => [] as never[]),
      agregarParadaViaje,
      actualizarEstadoParada: jest.fn(async () => ({} as never)),
      eliminarParadaViaje: jest.fn(async () => undefined),
    };
    const alertar = jest.fn();

    const { result, rerender } = renderHook(
      ({ viajeId }: { viajeId: string }) => useParadasSeguimientoViaje({
        viajeId,
        servicios: servicios as never,
        alertar,
      }),
      { initialProps: { viajeId: 'viaje-a' } },
    );

    act(() => {
      result.current.setNuevaParada('Parada del viaje anterior');
    });
    let operacion!: Promise<void>;
    act(() => {
      operacion = result.current.agregarParada();
    });

    expect(agregarParadaViaje).toHaveBeenCalledWith(
      'viaje-a',
      { nombre: 'Parada del viaje anterior' },
    );
    expect(result.current.guardandoParada).toBe(true);

    rerender({ viajeId: 'viaje-b' });

    expect(result.current.paradas).toEqual([]);
    expect(result.current.nuevaParada).toBe('');
    expect(result.current.guardandoParada).toBe(false);

    await act(async () => {
      respuesta.resolver({
        id: 'parada-a',
        nombre: 'Parada del viaje anterior',
        orden: 1,
        estado: 'pendiente',
      } as never);
      await operacion;
    });

    expect(result.current.paradas).toEqual([]);
    expect(result.current.nuevaParada).toBe('');
    expect(result.current.guardandoParada).toBe(false);
    expect(alertar).not.toHaveBeenCalled();
  });

  it('rechaza nombres repetidos ignorando tildes y espacios', async () => {
    const alertar = jest.fn();
    const servicios = {
      obtenerParadasViaje: jest.fn(async () => [{
        id: 'parada-1',
        nombre: 'Villa María',
        orden: 1,
        estado: 'pendiente',
      }] as never[]),
      agregarParadaViaje: jest.fn(async () => ({} as never)),
      actualizarEstadoParada: jest.fn(async () => ({} as never)),
      eliminarParadaViaje: jest.fn(async () => undefined),
    };
    const { result } = renderHook(() => useParadasSeguimientoViaje({
      viajeId: 'viaje-a',
      servicios: servicios as never,
      alertar,
    }));

    act(() => result.current.setParadas([{
      id: 'parada-1',
      nombre: 'Villa María',
      orden: 1,
      estado: 'pendiente',
    } as never]));
    act(() => result.current.setNuevaParada(' villa maria  '));
    await act(async () => { await result.current.agregarParada(); });

    expect(servicios.agregarParadaViaje).not.toHaveBeenCalled();
    expect(alertar).toHaveBeenCalledWith(
      'Parada repetida',
      'Esa parada ya forma parte del recorrido.',
    );
  });

  it('no permite superar veinte paradas durante el seguimiento', async () => {
    const alertar = jest.fn();
    const servicios = {
      obtenerParadasViaje: jest.fn(async () => [] as never[]),
      agregarParadaViaje: jest.fn(async () => ({} as never)),
      actualizarEstadoParada: jest.fn(async () => ({} as never)),
      eliminarParadaViaje: jest.fn(async () => undefined),
    };
    const { result } = renderHook(() => useParadasSeguimientoViaje({
      viajeId: 'viaje-a',
      servicios: servicios as never,
      alertar,
    }));
    act(() => result.current.setParadas(Array.from({ length: 20 }, (_, indice) => ({
      id: `parada-${indice}`,
      nombre: `Parada ${indice}`,
      orden: indice + 1,
      estado: 'pendiente',
    })) as never[]));
    act(() => result.current.setNuevaParada('Parada adicional'));
    await act(async () => { await result.current.agregarParada(); });

    expect(servicios.agregarParadaViaje).not.toHaveBeenCalled();
    expect(alertar).toHaveBeenCalledWith(
      'Límite de paradas',
      'Un recorrido puede tener hasta 20 paradas.',
    );
  });

  it('propaga fallos al cargar paradas para no confundirlos con una lista vacía', async () => {
    const error = new Error('No hay conexión con el servicio de paradas');
    const servicios = {
      obtenerParadasViaje: jest.fn(async () => { throw error; }),
      agregarParadaViaje: jest.fn(async () => ({} as never)),
      actualizarEstadoParada: jest.fn(async () => ({} as never)),
      eliminarParadaViaje: jest.fn(async () => undefined),
    };
    const { result } = renderHook(() => useParadasSeguimientoViaje({
      viajeId: 'viaje-a',
      servicios: servicios as never,
      alertar: jest.fn(),
    }));

    await expect(result.current.cargarParadas()).rejects.toBe(error);
  });

  it('ignora setters retenidos de la pantalla del viaje anterior', () => {
    const alertar = jest.fn();
    const servicios = {
      obtenerParadasViaje: jest.fn(async () => [] as never[]),
      agregarParadaViaje: jest.fn(async () => ({} as never)),
      actualizarEstadoParada: jest.fn(async () => ({} as never)),
      eliminarParadaViaje: jest.fn(async () => undefined),
    };

    const { result, rerender } = renderHook(
      ({ viajeId }: { viajeId: string }) => useParadasSeguimientoViaje({
        viajeId,
        servicios: servicios as never,
        alertar,
      }),
      { initialProps: { viajeId: 'viaje-a' } },
    );
    const establecerParadasAnteriores = result.current.setParadas;

    rerender({ viajeId: 'viaje-b' });
    act(() => {
      establecerParadasAnteriores([{
        id: 'parada-a',
        nombre: 'No debe aparecer',
        orden: 1,
        estado: 'pendiente',
      } as never]);
    });

    expect(result.current.paradas).toEqual([]);
  });
});
