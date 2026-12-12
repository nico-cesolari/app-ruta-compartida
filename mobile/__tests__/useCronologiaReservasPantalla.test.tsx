// Archivo: mobile/__tests__/useCronologiaReservasPantalla.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useCronologiaReservasPantalla } from '../src/modules/reservas/presentation/hooks/useCronologiaReservasPantalla';

type Solicitud = {
  id: string;
  creado: string;
  estado: string;
  viaje_id: string;
};

type Paquete = {
  id: string;
  creado: number;
  estado: string;
};

describe('useCronologiaReservasPantalla', () => {
  const opcionesBase = {
    reservaEntradaId: null,
    solicitudes: [{
      id: 'reserva-1',
      creado: '2026-11-01T10:00:00.000Z',
      estado: 'pendiente',
      viaje_id: 'viaje-1',
    }] as Solicitud[],
    paquetes: [] as Paquete[],
    detallesViajes: {},
    mostrarDatosDemo: true,
    actualizarSolicitudes: jest.fn(),
    limpiarEnServidor: jest.fn().mockResolvedValue(undefined),
    invalidarCache: jest.fn(),
    recargar: jest.fn().mockResolvedValue(undefined),
    establecerError: jest.fn(),
  };

  it('limpia la búsqueda y vuelve a Próximas al entrar una reserva nueva', () => {
    const { result, rerender } = renderHook(
      ({ reservaEntradaId }: { reservaEntradaId: string | null }) =>
        useCronologiaReservasPantalla({ ...opcionesBase, reservaEntradaId }),
      { initialProps: { reservaEntradaId: null } },
    );

    act(() => {
      result.current.setBusquedaActividad('Córdoba');
      result.current.cambiarFiltroActividad('canceladas');
    });
    expect(result.current.filtroActividad).toBe('canceladas');

    rerender({ reservaEntradaId: 'reserva-nueva' });

    expect(result.current.filtroActividad).toBe('proximas');
    expect(result.current.busquedaActividad).toBe('');
  });

  it('no habilita la limpieza de reservas cuando solo hay envíos cancelados', () => {
    const { result } = renderHook(() => useCronologiaReservasPantalla({
      ...opcionesBase,
      paquetes: [{
        id: 'paquete-cancelado',
        creado: 1793534400,
        estado: 'cancelado',
      }],
    }));

    expect(result.current.hayReservasCerradasParaLimpiar).toBe(false);
  });

  it('no habilita la limpieza por reservas demo cuando el modo demo está apagado', () => {
    const { result } = renderHook(() => useCronologiaReservasPantalla({
      ...opcionesBase,
      mostrarDatosDemo: false,
      solicitudes: [{
        id: 'reserva-demo-cerrada',
        creado: '2026-11-02T10:00:00.000Z',
        estado: 'cancelada',
        viaje_id: 'viaje-demo',
        es_demo: true,
      } as Solicitud & { es_demo: boolean }],
    }));

    expect(result.current.hayReservasCerradasParaLimpiar).toBe(false);
  });

  it('habilita la limpieza cuando existe una reserva cancelada o rechazada', () => {
    const { result } = renderHook(() => useCronologiaReservasPantalla({
      ...opcionesBase,
      solicitudes: [
        ...opcionesBase.solicitudes,
        {
          id: 'reserva-cerrada',
          creado: '2026-11-02T10:00:00.000Z',
          estado: 'rechazada',
          viaje_id: 'viaje-2',
        },
      ],
    }));

    expect(result.current.hayReservasCerradasParaLimpiar).toBe(true);
  });
});
