// Archivo: mobile/__tests__/useEstadoSolicitudesViajes.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useEstadoSolicitudesViajes } from '../src/presentation/hooks/useEstadoSolicitudesViajes';

const solicitudes = [
  { viaje_id: 'viaje-1', estado: 'aceptada' },
  { viaje_id: 'viaje-2', estado: 'pendiente' },
  { viaje_id: 'viaje-3', estado: 'cancelada' },
];

describe('useEstadoSolicitudesViajes', () => {
  it('separa reservas aceptadas y solicitudes pendientes', async () => {
    const obtenerSolicitudes = jest.fn().mockResolvedValue(solicitudes);
    const { result } = renderHook(() => useEstadoSolicitudesViajes({
      activa: true,
      usuarioId: 'usuario-1',
      obtenerSolicitudes,
      intervaloMs: 60_000,
    }));

    await waitFor(() => expect(result.current.reservasAceptadas).toEqual(['viaje-1']));
    expect(result.current.solicitudesEnviadas).toEqual(['viaje-2']);
    expect(obtenerSolicitudes).toHaveBeenCalledTimes(1);
  });

  it('cuenta solo reservas futuras y detecta un viaje GPS activo sin una segunda consulta de solicitudes', async () => {
    const ahora = Date.now();
    const obtenerSolicitudes = jest.fn().mockResolvedValue([
      { viaje_id: 'pasado', estado: 'aceptada', fecha_salida: new Date(ahora - 3_600_000).toISOString() },
      { viaje_id: 'futuro', estado: 'aceptada', fecha_salida: new Date(ahora + 3_600_000).toISOString() },
      { viaje_id: 'sin-fecha', estado: 'aceptada' },
      { viaje_id: 'pendiente', estado: 'pendiente', fecha_salida: new Date(ahora + 7_200_000).toISOString() },
    ]);
    const obtenerEstadoSeguimiento = jest.fn().mockResolvedValue(true);
    const { result } = renderHook(() => useEstadoSolicitudesViajes({
      activa: true,
      usuarioId: 'usuario-1',
      obtenerSolicitudes,
      obtenerEstadoSeguimiento,
      intervaloMs: 60_000,
    }));

    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.reservasAceptadas).toEqual(['pasado', 'futuro', 'sin-fecha']);
    expect(result.current.reservasProximas).toEqual(['futuro']);
    expect(result.current.viajeEnCursoId).toBe('pasado');
    expect(obtenerSolicitudes).toHaveBeenCalledTimes(1);
    expect(obtenerEstadoSeguimiento).toHaveBeenCalledTimes(1);
    expect(obtenerEstadoSeguimiento).toHaveBeenCalledWith('pasado');
  });

  it('mantiene la carga visible al cambiar de cuenta hasta recibir sus reservas', async () => {
    const obtenerSolicitudes = jest.fn().mockResolvedValue(solicitudes);
    const { rerender, result } = renderHook(
      ({ usuarioId }: { usuarioId: string }) => useEstadoSolicitudesViajes({
        activa: true,
        usuarioId,
        obtenerSolicitudes,
        intervaloMs: 60_000,
      }),
      { initialProps: { usuarioId: 'usuario-1' } },
    );

    await waitFor(() => expect(result.current.cargando).toBe(false));

    let resolver: ((valor: typeof solicitudes) => void) | undefined;
    obtenerSolicitudes.mockImplementationOnce(
      () => new Promise<typeof solicitudes>(resolve => { resolver = resolve; }),
    );
    rerender({ usuarioId: 'usuario-2' });

    expect(result.current.cargando).toBe(true);
    expect(result.current.reservasAceptadas).toEqual([]);
    expect(result.current.solicitudesEnviadas).toEqual([]);

    await act(async () => {
      resolver?.([{ viaje_id: 'viaje-nuevo', estado: 'aceptada' }]);
    });

    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.reservasAceptadas).toEqual(['viaje-nuevo']);
  });

  it('no consulta si la pantalla está inactiva', async () => {
    const obtenerSolicitudes = jest.fn().mockResolvedValue([]);
    renderHook(() => useEstadoSolicitudesViajes({
      activa: false,
      obtenerSolicitudes,
    }));

    await act(async () => { await Promise.resolve(); });
    expect(obtenerSolicitudes).not.toHaveBeenCalled();
  });

  it('conserva el último estado si una actualización falla', async () => {
    const obtenerSolicitudes = jest.fn()
      .mockResolvedValueOnce(solicitudes)
      .mockRejectedValueOnce(new Error('Sin conexión'));
    const { rerender, result } = renderHook(
      ({ usuarioId }: { usuarioId: string }) => useEstadoSolicitudesViajes({
        activa: true,
        usuarioId,
        obtenerSolicitudes,
        intervaloMs: 60_000,
      }),
      { initialProps: { usuarioId: 'usuario-1' } },
    );

    await waitFor(() => expect(result.current.reservasAceptadas).toEqual(['viaje-1']));
    rerender({ usuarioId: 'usuario-2' });
    await act(async () => { await Promise.resolve(); });

    expect(result.current.reservasAceptadas).toEqual([]);
    expect(result.current.solicitudesEnviadas).toEqual([]);
    expect(result.current.viajeEnCursoId).toBeNull();
  });
});
