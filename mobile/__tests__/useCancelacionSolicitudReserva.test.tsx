// Archivo: mobile/__tests__/useCancelacionSolicitudReserva.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import type { MutableRefObject } from 'react';
import type { SolicitudDto } from '../src/data/datasources/ViajesApi';
import { useCancelacionSolicitudReserva } from '../src/modules/reservas';

const solicitud = (overrides: Partial<SolicitudDto> = {}) => ({
  id: 'solicitud-1',
  estado: 'pendiente',
  ...overrides,
}) as SolicitudDto;

function crearOpciones(overrides: Partial<Parameters<typeof useCancelacionSolicitudReserva>[0]> = {}) {
  return {
    solicitudesEnProcesoRef: { current: new Set<string>() } as MutableRefObject<Set<string>>,
    estaMontada: jest.fn(() => true),
    cancelarSolicitud: jest.fn().mockResolvedValue(undefined),
    recargar: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('useCancelacionSolicitudReserva', () => {
  it('confirma la cancelación, recarga y libera el bloqueo', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useCancelacionSolicitudReserva(opciones));

    act(() => result.current.cancelar(solicitud()));
    await act(async () => result.current.confirmarCancelacion());

    expect(opciones.cancelarSolicitud).toHaveBeenCalledWith('solicitud-1');
    expect(opciones.recargar).toHaveBeenCalledTimes(1);
    expect(result.current.solicitudCancelando).toBeNull();
    expect(opciones.solicitudesEnProcesoRef.current.has('solicitud-1')).toBe(false);
    expect(result.current.cancelandoReserva).toBe(false);
  });

  it('no permite cancelar estados que ya no son modificables', () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useCancelacionSolicitudReserva(opciones));

    act(() => result.current.cancelar(solicitud({ estado: 'cancelada' })));

    expect(result.current.solicitudCancelando).toBeNull();
  });

  it('conserva el diálogo y muestra el error si falla la API', async () => {
    const opciones = crearOpciones({
      cancelarSolicitud: jest.fn().mockRejectedValue(new Error('No se pudo cancelar')),
    });
    const { result } = renderHook(() => useCancelacionSolicitudReserva(opciones));

    act(() => result.current.cancelar(solicitud()));
    await act(async () => result.current.confirmarCancelacion());

    expect(result.current.errorCancelacion).toBe('No se pudo cancelar');
    expect(result.current.solicitudCancelando?.id).toBe('solicitud-1');
    expect(opciones.solicitudesEnProcesoRef.current.has('solicitud-1')).toBe(false);
  });

  it('no informa fallo de cancelación cuando solo falla la recarga posterior', async () => {
    const opciones = crearOpciones({
      recargar: jest.fn().mockRejectedValue(new Error('Servicio temporalmente no disponible')),
    });
    const { result } = renderHook(() => useCancelacionSolicitudReserva(opciones));

    act(() => result.current.cancelar(solicitud()));
    await act(async () => result.current.confirmarCancelacion());

    expect(opciones.cancelarSolicitud).toHaveBeenCalledWith('solicitud-1');
    expect(result.current.solicitudCancelando).toBeNull();
    expect(result.current.errorCancelacion).toMatch(/se canceló, pero no pudimos actualizar/i);
    expect(result.current.cancelandoReserva).toBe(false);
    expect(opciones.solicitudesEnProcesoRef.current.has('solicitud-1')).toBe(false);
  });

  it('ignora la cancelación si ya hay otra operación en curso para esa solicitud', async () => {
    const opciones = crearOpciones();
    opciones.solicitudesEnProcesoRef.current.add('solicitud-1');
    const { result } = renderHook(() => useCancelacionSolicitudReserva(opciones));

    act(() => result.current.cancelar(solicitud()));
    await act(async () => result.current.confirmarCancelacion());

    expect(opciones.cancelarSolicitud).not.toHaveBeenCalled();
  });
});
