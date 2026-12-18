// Archivo: mobile/src/presentation/hooks/__tests__/useDatosSeguimientoViaje.test.ts
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ParadaViajeDto } from '../../../data/datasources/ViajesApi';
import { useDatosSeguimientoViaje } from '../useDatosSeguimientoViaje';

function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => {
    resolver = resolve;
  });
  return { promesa, resolver };
}

describe('useDatosSeguimientoViaje', () => {
  it('conserva el error y finaliza la carga si falla la consulta de paradas', async () => {
    const error = new Error('No se pudieron consultar las paradas');
    const viajesApi = {
      obtenerViaje: jest.fn(async () => ({ id: 'viaje-a' } as never)),
      obtenerUbicacionViaje: jest.fn(async () => ({ viaje_id: 'viaje-a' } as never)),
    };
    const setParadas = jest.fn();
    const { result } = renderHook(() => useDatosSeguimientoViaje({
      viajeId: 'viaje-a',
      viajesApi: viajesApi as never,
      cargarParadas: jest.fn(async () => { throw error; }),
      setParadas,
    }));

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
      expect(result.current.error).toBe(error.message);
    });
    expect(result.current.viaje).toEqual({ id: 'viaje-a' });
    expect(result.current.seguimiento).toEqual({ viaje_id: 'viaje-a' });
    expect(setParadas).toHaveBeenCalledWith([]);
  });

  it('oculta datos anteriores y descarta respuestas tardías al cambiar de viaje', async () => {
    const viajeAnterior = diferida<never>();
    const ubicacionAnterior = diferida<never>();
    const paradasAnteriores = diferida<ParadaViajeDto[]>();
    const viajeActual = diferida<never>();
    const ubicacionActual = diferida<never>();
    const paradasActuales = diferida<ParadaViajeDto[]>();

    const viajesApi = {
      obtenerViaje: jest.fn((id: string) => (
        id === 'viaje-a' ? viajeAnterior.promesa : viajeActual.promesa
      )),
      obtenerUbicacionViaje: jest.fn((id: string) => (
        id === 'viaje-a' ? ubicacionAnterior.promesa : ubicacionActual.promesa
      )),
    };
    const cargarParadasAnterior = jest.fn(() => paradasAnteriores.promesa);
    const cargarParadasActual = jest.fn(() => paradasActuales.promesa);
    const setParadas = jest.fn();
    const viajeB = { id: 'viaje-b' } as never;
    const seguimientoB = { viaje_id: 'viaje-b' } as never;
    const paradasB = [{ id: 'parada-b' }] as never[];

    const { result, rerender } = renderHook(
      ({ viajeId, cargarParadas }: {
        viajeId: string;
        cargarParadas: () => Promise<ParadaViajeDto[]>;
      }) => useDatosSeguimientoViaje({
        viajeId,
        viajesApi: viajesApi as never,
        cargarParadas,
        setParadas,
      }),
      {
        initialProps: {
          viajeId: 'viaje-a',
          cargarParadas: cargarParadasAnterior,
        },
      },
    );

    expect(viajesApi.obtenerViaje).toHaveBeenCalledWith('viaje-a');
    rerender({
      viajeId: 'viaje-b',
      cargarParadas: cargarParadasActual,
    });

    expect(result.current.viaje).toBeNull();
    expect(result.current.seguimiento).toBeNull();
    expect(result.current.cargando).toBe(true);

    await act(async () => {
      viajeActual.resolver(viajeB);
      ubicacionActual.resolver(seguimientoB);
      paradasActuales.resolver(paradasB);
      await Promise.all([
        viajeActual.promesa,
        ubicacionActual.promesa,
        paradasActuales.promesa,
      ]);
    });

    await waitFor(() => {
      expect(result.current.viaje).toBe(viajeB);
      expect(result.current.seguimiento).toBe(seguimientoB);
    });
    expect(setParadas).toHaveBeenCalledWith(paradasB);

    await act(async () => {
      viajeAnterior.resolver({ id: 'viaje-a' } as never);
      ubicacionAnterior.resolver({ viaje_id: 'viaje-a' } as never);
      paradasAnteriores.resolver([{ id: 'parada-a' } as never]);
      await Promise.all([
        viajeAnterior.promesa,
        ubicacionAnterior.promesa,
        paradasAnteriores.promesa,
      ]);
    });

    expect(result.current.viaje).toBe(viajeB);
    expect(result.current.seguimiento).toBe(seguimientoB);
    expect(setParadas).toHaveBeenCalledTimes(1);
  });
});
