// Archivo: mobile/__tests__/useEstadoBandejaReservas.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useEstadoBandejaReservas } from '../src/modules/reservas';

describe('useEstadoBandejaReservas', () => {
  it('mantiene la vista y los filtros de solicitudes recibidas', () => {
    const { result } = renderHook(() => useEstadoBandejaReservas({}));

    act(() => {
      result.current.setVista('recibidas');
      result.current.setBusquedaSolicitudesRecibidas('María');
      result.current.setFiltroSolicitudesRecibidas('confirmadas');
    });

    expect(result.current.vista).toBe('recibidas');
    expect(result.current.busquedaSolicitudesRecibidas).toBe('María');
    expect(result.current.filtroSolicitudesRecibidas).toBe('confirmadas');
  });

  it('abre las solicitudes de un viaje concreto y permite quitar ese filtro', () => {
    const { result } = renderHook(() => useEstadoBandejaReservas({
      vistaInicial: 'recibidas',
      viajeIdInicial: 'viaje-42',
    }));

    expect(result.current.vista).toBe('recibidas');
    expect(result.current.viajeIdFiltro).toBe('viaje-42');

    act(() => result.current.setViajeIdFiltro(null));
    expect(result.current.viajeIdFiltro).toBeNull();
  });

  it('cambia de bandeja y restablece los filtros al cambiar el modo activo', () => {
    const { result, rerender } = renderHook(
      ({ vistaInicial }: { vistaInicial: 'mias' | 'recibidas' }) =>
        useEstadoBandejaReservas({ vistaInicial }),
      { initialProps: { vistaInicial: 'mias' as const } },
    );

    act(() => {
      result.current.setVista('mias');
      result.current.setBusquedaSolicitudesRecibidas('búsqueda anterior');
      result.current.setFiltroSolicitudesRecibidas('cerradas');
    });

    rerender({ vistaInicial: 'recibidas' });
    expect(result.current.vista).toBe('recibidas');
    expect(result.current.busquedaSolicitudesRecibidas).toBe('');
    expect(result.current.filtroSolicitudesRecibidas).toBe('pendientes');

    act(() => {
      result.current.setVista('mias');
      result.current.setBusquedaSolicitudesRecibidas('otra búsqueda');
    });
    rerender({ vistaInicial: 'mias' });
    expect(result.current.vista).toBe('mias');
    expect(result.current.busquedaSolicitudesRecibidas).toBe('');
  });

  it('redirige a Mis reservas y restablece el filtro al entrar una reserva nueva', () => {
    let reservaEntradaId: string | null = null;
    const { result, rerender } = renderHook(() => useEstadoBandejaReservas({ reservaEntradaId }));

    act(() => {
      result.current.setVista('recibidas');
      result.current.setFiltroSolicitudesRecibidas('cerradas');
      result.current.setBusquedaSolicitudesRecibidas('Córdoba');
    });
    reservaEntradaId = 'solicitud-nueva';
    rerender({});

    expect(result.current.vista).toBe('mias');
    expect(result.current.filtroSolicitudesRecibidas).toBe('pendientes');
    expect(result.current.busquedaSolicitudesRecibidas).toBe('');
    expect(result.current.viajeIdFiltro).toBeNull();
  });

  it('restablece la bandeja al recibir una nueva navegación push al mismo destino', () => {
    const { result, rerender } = renderHook(
      ({ navegacionId }: { navegacionId: number }) => useEstadoBandejaReservas({
        vistaInicial: 'recibidas',
        viajeIdInicial: 'viaje-1',
        navegacionId,
      }),
      { initialProps: { navegacionId: 1 } },
    );

    act(() => {
      result.current.setVista('mias');
      result.current.setViajeIdFiltro(null);
      result.current.setBusquedaSolicitudesRecibidas('búsqueda anterior');
      result.current.setFiltroSolicitudesRecibidas('cerradas');
    });

    // La ruta entrante tiene los mismos parámetros, pero es un nuevo evento.
    rerender({ navegacionId: 2 });

    expect(result.current.vista).toBe('recibidas');
    expect(result.current.viajeIdFiltro).toBe('viaje-1');
    expect(result.current.busquedaSolicitudesRecibidas).toBe('');
    expect(result.current.filtroSolicitudesRecibidas).toBe('pendientes');
  });

});
