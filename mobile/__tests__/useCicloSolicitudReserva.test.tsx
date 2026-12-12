// Archivo: mobile/__tests__/useCicloSolicitudReserva.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useCicloSolicitudReserva } from '../src/presentation/hooks/useCicloSolicitudReserva';
import type { Ride } from '../src/modules/viajes';
import type { ViajeDto } from '../src/data/datasources/ViajesApi';

const viaje = { id: 'viaje-1' } as Ride;

function crearOpciones(overrides: Partial<Parameters<typeof useCicloSolicitudReserva>[0]> = {}) {
  return {
    dispatch: jest.fn(),
    enviandoRef: { current: false },
    reducirMovimiento: true,
    setPasajeros: jest.fn(),
    obtenerPasajerosGuardados: jest.fn().mockResolvedValue([{ id: 'pasajero-1' }]),
    obtenerAmigos: jest.fn().mockResolvedValue([{ google_id: 'amigo-1' }]),
    obtenerViaje: jest.fn().mockResolvedValue({
      asientos_totales: 4,
      asientos_disponibles: 4,
      layout_asientos: [
        { id: 'driver', etiqueta: 'Conductor', rol: 'conductor', x: 13.75, y: 44.5, width: 25.5, height: 16.065 },
        { id: 'front_right', etiqueta: 'Acompañante', rol: 'pasajero', x: 59.75, y: 44.5, width: 25.5, height: 16.065 },
        { id: 'rear_left', etiqueta: 'Trasero izquierdo', rol: 'pasajero', x: 11.25, y: 73.9675, width: 25.5, height: 16.065 },
      ],
      asientos_ocupados: [],
      asientos_ocupados_conductor: [],
      asientos_no_disponibles: [],
      asientos_reservados: [],
      asientos_reservados_pendientes: [],
      asientos_bloqueados: [],
      tipo_vehiculo: 'auto',
      vehiculo_marca_modelo: 'Toyota Corolla',
    } as unknown as ViajeDto),
    ...overrides,
  };
}

describe('useCicloSolicitudReserva', () => {
  it('reinicia el formulario y carga acompañantes al abrir otro viaje', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useCicloSolicitudReserva(opciones));

    act(() => result.current.abrirSolicitudReserva(viaje));
    await waitFor(() => {
      expect(result.current.cargandoPasajerosReserva).toBe(false);
      expect(result.current.cargandoPlanoAsientos).toBe(false);
    });

    expect(opciones.dispatch).toHaveBeenCalledWith({ tipo: 'abrir', viaje, metodoPago: null });
    expect(opciones.dispatch).toHaveBeenCalledWith({
      tipo: 'actualizar-viaje',
      viaje: expect.objectContaining({
        layoutAsientos: expect.arrayContaining([
          expect.objectContaining({ id: 'rear_left', x: 11.25, width: 25.5 }),
        ]),
        vehiculoMarcaModelo: 'Toyota Corolla',
        asientosTotales: 4,
      }),
    });
    expect(result.current.cargandoPlanoAsientos).toBe(false);
    expect(result.current.errorPlanoAsientos).toBeNull();
    expect(opciones.obtenerViaje).toHaveBeenCalledWith(viaje.id);
    expect(opciones.setPasajeros).toHaveBeenCalledWith([]);
    expect(opciones.obtenerPasajerosGuardados).toHaveBeenCalledTimes(1);
    expect(opciones.obtenerAmigos).toHaveBeenCalledTimes(1);
    expect(result.current.pasajerosGuardadosReserva).toHaveLength(1);
    expect(result.current.amigosReserva).toHaveLength(1);
    expect(result.current.pasoReserva).toBe(1);
    expect(result.current.viajaConMascotaReserva).toBe(false);
  });

  it('no abre ni cierra la hoja mientras se envía una solicitud', async () => {
    const opciones = crearOpciones({ enviandoRef: { current: true } });
    const { result } = renderHook(() => useCicloSolicitudReserva(opciones));

    act(() => result.current.abrirSolicitudReserva(viaje));
    await act(async () => result.current.cerrarSolicitudReserva());

    expect(opciones.dispatch).not.toHaveBeenCalled();
    expect(opciones.obtenerPasajerosGuardados).not.toHaveBeenCalled();
    expect(opciones.obtenerViaje).not.toHaveBeenCalled();
  });

  it('permite reintentar la carga del plano si el detalle del viaje falla', async () => {
    const opciones = crearOpciones({
      obtenerViaje: jest.fn()
        .mockRejectedValueOnce(new Error('Sin conexión'))
        .mockResolvedValueOnce({
          asientos_totales: 4,
          asientos_disponibles: 4,
          layout_asientos: [
            { id: 'driver', etiqueta: 'Conductor', rol: 'conductor', x: 13.75, y: 44.5, width: 25.5, height: 16.065 },
            { id: 'front_right', etiqueta: 'Acompañante', rol: 'pasajero', x: 59.75, y: 44.5, width: 25.5, height: 16.065 },
          ],
        } as unknown as ViajeDto),
    });
    const { result } = renderHook(() => useCicloSolicitudReserva(opciones));

    act(() => result.current.abrirSolicitudReserva(viaje));
    await waitFor(() => expect(result.current.errorPlanoAsientos).toBeTruthy());
    expect(result.current.cargandoPlanoAsientos).toBe(false);

    act(() => result.current.reintentarCargarPlanoAsientos());
    await waitFor(() => {
      expect(result.current.errorPlanoAsientos).toBeNull();
      expect(result.current.cargandoPlanoAsientos).toBe(false);
    });
    expect(opciones.obtenerViaje).toHaveBeenCalledTimes(2);
    expect(opciones.dispatch).toHaveBeenCalledWith(expect.objectContaining({
      tipo: 'actualizar-viaje',
      viaje: expect.objectContaining({ layoutAsientos: expect.any(Array) }),
    }));
  });

  it('cierra la hoja e invalida la carga pendiente de acompañantes', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useCicloSolicitudReserva(opciones));

    act(() => result.current.abrirSolicitudReserva(viaje));
    await act(async () => result.current.cerrarSolicitudReserva());

    expect(opciones.dispatch).toHaveBeenLastCalledWith({ tipo: 'cerrar' });
    expect(result.current.cargandoPasajerosReserva).toBe(false);
  });

  it('ignora respuestas de acompañantes que llegan después de abrir otro viaje', async () => {
    let liberarPrimera: ((valor: { id: string }[]) => void) | undefined;
    const opciones = crearOpciones({
      obtenerPasajerosGuardados: jest.fn()
        .mockImplementationOnce(() => new Promise(resolve => { liberarPrimera = resolve; }))
        .mockResolvedValueOnce([{ id: 'pasajero-nuevo' }]),
    });
    const { result } = renderHook(() => useCicloSolicitudReserva(opciones));

    act(() => result.current.abrirSolicitudReserva(viaje));
    act(() => result.current.abrirSolicitudReserva({ ...viaje, id: 'viaje-2' }));
    await waitFor(() => expect(result.current.pasajerosGuardadosReserva[0]?.id).toBe('pasajero-nuevo'));
    await act(async () => { liberarPrimera?.([{ id: 'pasajero-viejo' }]); });

    expect(result.current.pasajerosGuardadosReserva[0]?.id).toBe('pasajero-nuevo');
  });
});
