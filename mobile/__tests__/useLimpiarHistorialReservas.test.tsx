// Archivo: mobile/__tests__/useLimpiarHistorialReservas.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useLimpiarHistorialReservas } from '../src/modules/reservas';

type Solicitud = { id: string; estado: string };
const solicitudesIniciales: Solicitud[] = [
  { id: 'activa', estado: 'aceptada' },
  { id: 'cancelada', estado: 'cancelada' },
  { id: 'rechazada', estado: 'rechazada' },
];

function crearOpciones(overrides: Partial<Parameters<typeof useLimpiarHistorialReservas<Solicitud>>[0]> = {}) {
  return {
    solicitudes: solicitudesIniciales,
    actualizarSolicitudes: jest.fn(),
    hayReservasCerradas: true,
    limpiarEnServidor: jest.fn().mockResolvedValue(undefined),
    invalidarCache: jest.fn(),
    recargar: jest.fn().mockResolvedValue(undefined),
    establecerError: jest.fn(),
    animarCambio: jest.fn(),
    ...overrides,
  };
}

describe('useLimpiarHistorialReservas', () => {
  it('limpia en servidor, invalida caché y vuelve a cargar', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useLimpiarHistorialReservas<Solicitud>(opciones));

    await act(async () => result.current.limpiarHistorialCerrado());

    expect(opciones.actualizarSolicitudes).toHaveBeenCalledTimes(1);
    const actualizar = (opciones.actualizarSolicitudes as jest.Mock).mock.calls[0][0];
    expect(actualizar(solicitudesIniciales)).toEqual([{ id: 'activa', estado: 'aceptada' }]);
    expect(opciones.limpiarEnServidor).toHaveBeenCalledTimes(1);
    expect(opciones.invalidarCache).toHaveBeenCalledTimes(1);
    expect(opciones.recargar).toHaveBeenCalledWith(true);
    expect(opciones.animarCambio).toHaveBeenCalledTimes(2);
    expect(result.current.limpiandoHistorial).toBe(false);
  });

  it('restaura las solicitudes y muestra error cuando falla el servidor', async () => {
    const opciones = crearOpciones({
      limpiarEnServidor: jest.fn().mockRejectedValue(new Error('Sin conexión')),
    });
    const { result } = renderHook(() => useLimpiarHistorialReservas<Solicitud>(opciones));

    await act(async () => result.current.limpiarHistorialCerrado());

    expect(opciones.actualizarSolicitudes).toHaveBeenCalledTimes(2);
    expect((opciones.actualizarSolicitudes as jest.Mock).mock.calls[1][0]).toBe(solicitudesIniciales);
    expect(opciones.establecerError).toHaveBeenCalledWith('Sin conexión');
    expect(opciones.invalidarCache).not.toHaveBeenCalled();
    expect(result.current.limpiandoHistorial).toBe(false);
  });

  it('no restaura el historial si el servidor limpió pero falla la recarga', async () => {
    const opciones = crearOpciones({
      recargar: jest.fn().mockRejectedValue(new Error('Error al refrescar')),
    });
    const { result } = renderHook(() => useLimpiarHistorialReservas<Solicitud>(opciones));

    await act(async () => result.current.limpiarHistorialCerrado());

    expect(opciones.limpiarEnServidor).toHaveBeenCalledTimes(1);
    expect(opciones.invalidarCache).toHaveBeenCalledTimes(1);
    expect(opciones.actualizarSolicitudes).toHaveBeenCalledTimes(1);
    expect(opciones.establecerError).toHaveBeenCalledWith(
      'El historial se limpió, pero no pudimos actualizar la pantalla. Deslizá para actualizar.',
    );
    expect(result.current.limpiandoHistorial).toBe(false);
  });

  it('no inicia la operación si no hay reservas cerradas', async () => {
    const opciones = crearOpciones({ hayReservasCerradas: false });
    const { result } = renderHook(() => useLimpiarHistorialReservas<Solicitud>(opciones));

    await act(async () => result.current.limpiarHistorialCerrado());

    expect(opciones.limpiarEnServidor).not.toHaveBeenCalled();
    expect(opciones.actualizarSolicitudes).not.toHaveBeenCalled();
  });

  it('evita operaciones simultáneas duplicadas', async () => {
    let liberar: (() => void) | undefined;
    const espera = new Promise<void>(resolve => { liberar = resolve; });
    const opciones = crearOpciones({ limpiarEnServidor: jest.fn().mockReturnValue(espera) });
    const { result } = renderHook(() => useLimpiarHistorialReservas<Solicitud>(opciones));

    let primera!: Promise<void>;
    act(() => { primera = result.current.limpiarHistorialCerrado(); });
    await act(async () => { await result.current.limpiarHistorialCerrado(); });
    expect(opciones.limpiarEnServidor).toHaveBeenCalledTimes(1);

    await act(async () => { liberar?.(); await primera; });
    expect(result.current.limpiandoHistorial).toBe(false);
  });
  it('no intenta recargar ni restaurar estado de pantalla tras desmontarse', async () => {
    let liberar: (() => void) | undefined;
    const pendiente = new Promise<void>(resolve => { liberar = resolve; });
    const opciones = crearOpciones({ limpiarEnServidor: jest.fn().mockReturnValue(pendiente) });
    const { result, unmount } = renderHook(() => useLimpiarHistorialReservas<Solicitud>(opciones));

    let operacion!: Promise<void>;
    act(() => { operacion = result.current.limpiarHistorialCerrado(); });
    unmount();
    await act(async () => {
      liberar?.();
      await operacion;
    });

    expect(opciones.invalidarCache).toHaveBeenCalledTimes(1);
    expect(opciones.recargar).not.toHaveBeenCalled();
    expect(opciones.actualizarSolicitudes).toHaveBeenCalledTimes(1);
  });

});
