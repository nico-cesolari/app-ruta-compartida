// Archivo: mobile/__tests__/useEnvioSolicitudReserva.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useEnvioSolicitudReserva } from '../src/presentation/hooks/useEnvioSolicitudReserva';
import type { Ride } from '../src/modules/viajes';
import type { PasajeroReservaBorrador } from '../src/modules/reservas';

const viaje = { id: 'viaje-1', aceptaMascotas: true, aceptaBebes: true, asientosLibres: 2 } as Ride;
const pasajero: PasajeroReservaBorrador = {
  clave: 'p1', usuario_id: 'usuario-1', nombre: 'Ana', apellido: 'Pérez',
  fechaNacimientoTexto: '', nacionalidad: '', genero: '', tieneCuenta: true,
  modo: 'yo', pasajeroGuardadoId: null, guardarEnProximos: false, metodoPago: 'efectivo',
};

function crearOpciones(overrides: Partial<Parameters<typeof useEnvioSolicitudReserva>[0]> = {}) {
  return {
    dispatch: jest.fn(),
    enviandoRef: { current: false },
    validarAsientos: jest.fn(() => null),
    layoutPredeterminado: [{ id: 'A1', etiqueta: '1', rol: 'pasajero' as const, x: 0, y: 0, width: 1, height: 1 }],
    solicitar: jest.fn().mockResolvedValue({ id: 'solicitud-1', estado: 'pendiente', cantidad_asientos: 1 }),
    guardarPasajero: jest.fn().mockResolvedValue(undefined),
    obtenerViaje: jest.fn().mockResolvedValue({ id: 'viaje-1', asientos_disponibles: 1 }),
    recargar: jest.fn().mockResolvedValue(undefined),
    animarCierre: jest.fn().mockResolvedValue(undefined),
    limpiarPasajeros: jest.fn(),
    alConfirmar: jest.fn(),
    ...overrides,
  };
}

const entrada = {
  viaje, asientosSeleccionados: ['A1'], asientosDisponibles: 2,
  pasajeros: [pasajero], motivoViaje: 'trabajo' as const, detalleMotivoViaje: '',
  viajaConMascota: false, detalleMascotas: '',
  viajaConBebe: false, detalleBebes: '', confirmoCondicionesBebe: false,
};

describe('useEnvioSolicitudReserva', () => {
  it('valida y despacha una solicitud, limpia el formulario y confirma', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useEnvioSolicitudReserva(opciones));

    await act(async () => result.current.reservar(entrada));

    expect(opciones.solicitar).toHaveBeenCalledWith(expect.objectContaining({
      viajeId: 'viaje-1', cantidadAsientos: 1, asientosIds: ['A1'],
    }), expect.any(String));
    expect(opciones.dispatch).toHaveBeenCalledWith({ tipo: 'iniciar-envio' });
    expect(opciones.dispatch).toHaveBeenCalledWith({ tipo: 'confirmar-envio' });
    expect(opciones.limpiarPasajeros).toHaveBeenCalledTimes(1);
    expect(opciones.alConfirmar).toHaveBeenCalledWith(viaje, 1, 'pendiente', expect.objectContaining({ id: 'solicitud-1' }));
    expect(opciones.enviandoRef.current).toBe(false);
  });

  it('mantiene la confirmación aunque falle la recarga secundaria', async () => {
    const opciones = crearOpciones({
      recargar: jest.fn().mockRejectedValue(new Error('No se pudo actualizar la lista.')),
    });
    const { result } = renderHook(() => useEnvioSolicitudReserva(opciones));

    await act(async () => {
      await result.current.reservar(entrada);
      await Promise.resolve();
    });

    expect(opciones.dispatch).toHaveBeenCalledWith({ tipo: 'confirmar-envio' });
    expect(opciones.alConfirmar).toHaveBeenCalledTimes(1);
    expect(opciones.enviandoRef.current).toBe(false);
  });

  it('reutiliza la clave idempotente cuando el primer intento termina con error de red', async () => {
    const solicitar = jest.fn()
      .mockRejectedValueOnce(new Error('No se pudo conectar.'))
      .mockResolvedValue({ id: 'solicitud-1', estado: 'pendiente', cantidad_asientos: 1 });
    const opciones = crearOpciones({ solicitar });
    const { result } = renderHook(() => useEnvioSolicitudReserva(opciones));

    await act(async () => result.current.reservar(entrada));
    await act(async () => result.current.reservar(entrada));

    expect(solicitar).toHaveBeenCalledTimes(2);
    expect(solicitar.mock.calls[0][1]).toBeTruthy();
    expect(solicitar.mock.calls[1][1]).toBe(solicitar.mock.calls[0][1]);
  });

  it('no envía cuando la validación de asientos falla', async () => {
    const opciones = crearOpciones({ validarAsientos: jest.fn(() => 'Elegí un asiento válido.') });
    const { result } = renderHook(() => useEnvioSolicitudReserva(opciones));

    await act(async () => result.current.reservar(entrada));

    expect(opciones.dispatch).toHaveBeenCalledWith({ tipo: 'error-validacion', mensaje: 'Elegí un asiento válido.' });
    expect(opciones.solicitar).not.toHaveBeenCalled();
  });

  it('reconcilia el plano cuando el servidor rechaza una reserva por disponibilidad', async () => {
    const opciones = crearOpciones({
      solicitar: jest.fn().mockRejectedValue(new Error('Los asientos ya no están disponibles.')),
      obtenerViaje: jest.fn().mockResolvedValue({
        asientos_disponibles: 1,
        asientos_ocupados: ['A2'],
        layout_asientos: [{ id: 'A1', rol: 'pasajero' }, { id: 'A2', rol: 'pasajero' }],
      }),
    });
    const { result } = renderHook(() => useEnvioSolicitudReserva(opciones));

    await act(async () => result.current.reservar(entrada));

    expect(opciones.dispatch).toHaveBeenCalledWith(expect.objectContaining({
      tipo: 'fallo-envio', mensaje: 'Los asientos ya no están disponibles.',
    }));
    expect(opciones.dispatch).toHaveBeenCalledWith(expect.objectContaining({
      tipo: 'reconciliar-asientos', idsValidos: ['A1', 'A2'], bloqueados: ['A2'], maximo: 1,
    }));
    expect(opciones.recargar).toHaveBeenCalledTimes(1);
    expect(opciones.enviandoRef.current).toBe(false);
  });

  it('ignora envíos duplicados mientras la primera operación sigue en curso', async () => {
    let liberar: ((value: { id: string; estado: 'pendiente'; cantidad_asientos: number }) => void) | undefined;
    const opciones = crearOpciones({
      solicitar: jest.fn(() => new Promise(resolve => { liberar = resolve; })),
    });
    const { result } = renderHook(() => useEnvioSolicitudReserva(opciones));

    let primera!: Promise<void>;
    act(() => { primera = result.current.reservar(entrada); });
    await act(async () => result.current.reservar(entrada));
    expect(opciones.solicitar).toHaveBeenCalledTimes(1);

    await act(async () => {
      liberar?.({ id: 'solicitud-1', estado: 'pendiente', cantidad_asientos: 1 });
      await primera;
    });
  });
});
