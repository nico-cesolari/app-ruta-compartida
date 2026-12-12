// Archivo: mobile/__tests__/useParadasSeguimientoViaje.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ParadaViajeDto } from '../src/data/datasources/ViajesApi';
import { useParadasSeguimientoViaje } from '../src/presentation/hooks/useParadasSeguimientoViaje';

jest.mock('expo-haptics', () => ({
  __esModule: true,
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  NotificationFeedbackType: { Success: 'success' },
}));

function crearParada(id: string, orden: number): ParadaViajeDto {
  return {
    id,
    viaje_id: 'viaje-1',
    conductor_id: 'conductor-1',
    orden,
    nombre: `Parada ${orden}`,
    estado: 'pendiente',
    creado: '2026-11-01T12:00:00.000Z',
    actualizado: '2026-11-01T12:00:00.000Z',
  };
}

function preparar() {
  const paradaUno = crearParada('parada-1', 1);
  const paradaDos = crearParada('parada-2', 2);
  const servicios = {
    obtenerParadasViaje: jest.fn().mockResolvedValue([paradaUno, paradaDos]),
    agregarParadaViaje: jest.fn().mockResolvedValue(crearParada('parada-3', 3)),
    actualizarEstadoParada: jest.fn().mockImplementation(
      async (_viajeId: string, paradaId: string, estado: 'pendiente' | 'completada') => ({
        ...paradaUno,
        id: paradaId,
        estado,
      }),
    ),
    eliminarParadaViaje: jest.fn().mockResolvedValue({ ok: true }),
  };
  const alertar = jest.fn();
  const hook = renderHook(() => useParadasSeguimientoViaje({
    viajeId: 'viaje-1',
    servicios,
    alertar,
  }));
  return { ...hook, servicios, alertar, paradaUno, paradaDos };
}

describe('useParadasSeguimientoViaje', () => {
  it('carga las paradas o devuelve una lista vacía cuando falla la consulta', async () => {
    const { result, servicios } = preparar();

    await act(async () => {
      const paradas = await result.current.cargarParadas();
      result.current.setParadas(paradas);
    });

    expect(servicios.obtenerParadasViaje).toHaveBeenCalledWith('viaje-1');
    expect(result.current.paradas.map(parada => parada.id))
      .toEqual(['parada-1', 'parada-2']);

    servicios.obtenerParadasViaje.mockRejectedValueOnce(new Error('Sin conexión'));
    await act(async () => {
      result.current.setParadas(await result.current.cargarParadas());
    });
    expect(result.current.paradas).toEqual([]);
  });

  it('agrega una parada con el nombre limpio y conserva el orden', async () => {
    const { result, servicios } = preparar();
    act(() => result.current.setNuevaParada('  Terminal de ómnibus  '));

    await act(async () => result.current.agregarParada());

    expect(servicios.agregarParadaViaje).toHaveBeenCalledWith(
      'viaje-1',
      { nombre: 'Terminal de ómnibus' },
    );
    expect(result.current.paradas.map(parada => parada.id)).toEqual(['parada-3']);
    expect(result.current.nuevaParada).toBe('');
    expect(result.current.guardandoParada).toBe(false);
  });

  it('alterna el estado entre pendiente y completada', async () => {
    const { result, servicios, paradaUno } = preparar();
    act(() => result.current.setParadas([paradaUno]));
    await act(async () => result.current.actualizarParada(paradaUno));

    expect(servicios.actualizarEstadoParada).toHaveBeenCalledWith(
      'viaje-1',
      'parada-1',
      'completada',
    );
    expect(result.current.paradas[0]).toMatchObject({
      id: 'parada-1',
      estado: 'completada',
    });
  });

  it('confirma la eliminación y normaliza el orden de las paradas restantes', async () => {
    const { result, alertar, servicios, paradaUno, paradaDos } = preparar();
    act(() => result.current.setParadas([paradaUno, paradaDos]));

    act(() => result.current.quitarParada(paradaUno));
    const botones = alertar.mock.calls[0][2] as {
      text?: string;
      onPress?: () => void;
    }[];
    act(() => botones.find(boton => boton.text === 'Eliminar')?.onPress?.());

    await waitFor(() => expect(servicios.eliminarParadaViaje).toHaveBeenCalledWith(
      'viaje-1',
      'parada-1',
    ));
    await waitFor(() => {
      expect(result.current.paradas).toEqual([{ ...paradaDos, orden: 1 }]);
    });
  });

  it('rechaza nombres demasiado cortos sin llamar a la API', async () => {
    const { result, servicios } = preparar();
    act(() => result.current.setNuevaParada(' '));

    await act(async () => result.current.agregarParada());

    expect(servicios.agregarParadaViaje).not.toHaveBeenCalled();
    expect(result.current.guardandoParada).toBe(false);
  });
});
