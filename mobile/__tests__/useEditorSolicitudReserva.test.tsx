// Archivo: mobile/__tests__/useEditorSolicitudReserva.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import type { Dispatch, SetStateAction } from 'react';
import type { SolicitudDto } from '../src/modules/reservas/data/dto/ReservasDtos';
import type { ViajeDto } from '../src/modules/viajes';
import { useEditorSolicitudReserva } from '../src/modules/reservas/presentation/hooks/useEditorSolicitudReserva';

const solicitud = (overrides: Partial<SolicitudDto> = {}) => ({
  id: 'solicitud-1',
  viaje_id: 'viaje-1',
  estado: 'pendiente',
  asientos_ids: ['A1'],
  cantidad_asientos: 1,
  metodo_pago: 'transferencia',
  ...overrides,
}) as SolicitudDto;

const viaje = (overrides: Partial<ViajeDto> = {}) => ({
  id: 'viaje-1',
  origen: 'Villa María',
  destino: 'Córdoba',
  ...overrides,
}) as ViajeDto;

function crearOpciones(overrides: Partial<Parameters<typeof useEditorSolicitudReserva>[0]> = {}) {
  return {
    detallesViajes: {},
    setDetallesViajes: jest.fn() as unknown as Dispatch<SetStateAction<Record<string, ViajeDto>>>,
    setMisSolicitudes: jest.fn() as unknown as Dispatch<SetStateAction<SolicitudDto[]>>,
    solicitudesEnProcesoRef: { current: new Set<string>() },
    estaMontada: jest.fn(() => true),
    obtenerViaje: jest.fn().mockResolvedValue(viaje()),
    modificarSolicitud: jest.fn().mockResolvedValue({
      id: 'solicitud-1',
      estado: 'pendiente',
      cantidad_asientos: 2,
      metodo_pago: 'efectivo',
    }),
    recargar: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('useEditorSolicitudReserva', () => {
  it('abre la solicitud con datos cacheados sin volver a consultar el viaje', async () => {
    const detalle = viaje();
    const opciones = crearOpciones({ detallesViajes: { 'viaje-1': detalle } });
    const { result } = renderHook(() => useEditorSolicitudReserva(opciones));

    await act(async () => {
      await result.current.abrir(solicitud());
    });

    expect(result.current.solicitud?.id).toBe('solicitud-1');
    expect(result.current.viaje).toBe(detalle);
    expect(result.current.asientos).toEqual(['A1']);
    expect(result.current.metodoPago).toBe('transferencia');
    expect(opciones.obtenerViaje).not.toHaveBeenCalled();
  });

  it('no aplica la respuesta de una consulta anterior al cambiar de solicitud', async () => {
    let resolver!: (value: ViajeDto) => void;
    const opciones = crearOpciones({
      obtenerViaje: jest.fn(() => new Promise<ViajeDto>(resolve => { resolver = resolve; })),
      detallesViajes: { 'viaje-2': viaje({ id: 'viaje-2' }) },
    });
    const { result } = renderHook(() => useEditorSolicitudReserva(opciones));

    await act(async () => {
      void result.current.abrir(solicitud());
      await result.current.abrir(solicitud({ id: 'solicitud-2', viaje_id: 'viaje-2' }));
    });

    await act(async () => {
      resolver(viaje());
    });

    expect(result.current.solicitud?.id).toBe('solicitud-2');
    expect(result.current.viaje?.id).toBe('viaje-2');
    expect(opciones.setDetallesViajes).not.toHaveBeenCalled();
  });

  it('sincroniza los asientos guardados y descarta el detalle obsoleto', async () => {
    const estadoSolicitudes = [solicitud()];
    const setMisSolicitudes = jest.fn((actualizacion: SetStateAction<SolicitudDto[]>) => {
      const siguientes = typeof actualizacion === 'function'
        ? actualizacion(estadoSolicitudes)
        : actualizacion;
      estadoSolicitudes.splice(0, estadoSolicitudes.length, ...siguientes);
    });
    const detalles = { 'viaje-1': viaje({ asientos_disponibles: 3 }) };
    let estadoDetalles: Record<string, ViajeDto> = { ...detalles };
    const setDetallesViajes = jest.fn((actualizacion: SetStateAction<Record<string, ViajeDto>>) => {
      estadoDetalles = typeof actualizacion === 'function'
        ? actualizacion(estadoDetalles)
        : actualizacion;
    });
    const recargar = jest.fn().mockResolvedValue(undefined);
    const opciones = crearOpciones({
      detallesViajes: detalles,
      setMisSolicitudes: setMisSolicitudes as unknown as Dispatch<SetStateAction<SolicitudDto[]>>,
      setDetallesViajes: setDetallesViajes as unknown as Dispatch<SetStateAction<Record<string, ViajeDto>>>,
      recargar,
      modificarSolicitud: jest.fn().mockResolvedValue({
        id: 'solicitud-1',
        estado: 'pendiente',
        cantidad_asientos: 2,
        metodo_pago: 'efectivo',
      }),
    });
    const { result } = renderHook(() => useEditorSolicitudReserva(opciones));

    await act(async () => {
      await result.current.abrir(solicitud());
      result.current.setAsientos(['A2', 'A3']);
      result.current.setMetodoPago('efectivo');
    });
    await act(async () => {
      await result.current.guardar();
    });

    expect(estadoSolicitudes[0].asientos_ids).toEqual(['A2', 'A3']);
    expect(estadoSolicitudes[0].cantidad_asientos).toBe(2);
    expect(estadoSolicitudes[0].metodo_pago).toBe('efectivo');
    expect(estadoDetalles).not.toHaveProperty('viaje-1');
    expect(recargar).toHaveBeenCalledTimes(1);
    expect(result.current.solicitud).toBeNull();
  });

  it('rechaza asientos que ya no pertenecen al layout del vehículo', async () => {
    const opciones = crearOpciones({
      detallesViajes: {
        'viaje-1': viaje({
          layout_asientos: [
            { id: 'A1', etiqueta: '1', rol: 'pasajero', x: 0, y: 0, width: 1, height: 1 },
            { id: 'A2', etiqueta: '2', rol: 'pasajero', x: 1, y: 0, width: 1, height: 1 },
          ],
        }),
      },
    });
    const { result } = renderHook(() => useEditorSolicitudReserva(opciones));

    await act(async () => result.current.abrir(solicitud()));
    act(() => result.current.setAsientos(['A9']));
    await act(async () => result.current.guardar());

    expect(result.current.error).toMatch(/ya no pertenecen al vehículo/i);
    expect(opciones.modificarSolicitud).not.toHaveBeenCalled();
  });

  it('rechaza asientos que fueron ocupados por otra reserva', async () => {
    const opciones = crearOpciones({
      detallesViajes: {
        'viaje-1': viaje({
          layout_asientos: [{ id: 'A2', etiqueta: '2', rol: 'pasajero', x: 0, y: 0, width: 1, height: 1 }],
          asientos_ocupados: ['A2'],
        }),
      },
    });
    const { result } = renderHook(() => useEditorSolicitudReserva(opciones));

    await act(async () => result.current.abrir(solicitud({ asientos_ids: ['A1'] })));
    act(() => result.current.setAsientos(['A2']));
    await act(async () => result.current.guardar());

    expect(result.current.error).toMatch(/ya fueron ocupados o bloqueados/i);
    expect(opciones.modificarSolicitud).not.toHaveBeenCalled();
  });

  it('valida que haya al menos un asiento antes de guardar', async () => {
    const opciones = crearOpciones({
      detallesViajes: { 'viaje-1': viaje() },
    });
    const { result } = renderHook(() => useEditorSolicitudReserva(opciones));

    await act(async () => {
      await result.current.abrir(solicitud({ asientos_ids: [] }));
    });
    await act(async () => {
      await result.current.guardar();
    });

    expect(result.current.error).toBe('Elegí al menos un asiento para continuar.');
    expect(opciones.modificarSolicitud).not.toHaveBeenCalled();
  });
});
