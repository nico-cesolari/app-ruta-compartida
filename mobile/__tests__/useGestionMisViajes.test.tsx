// Archivo: mobile/__tests__/useGestionMisViajes.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ViajeDto } from '../src/modules/viajes';
import { useGestionMisViajes } from '../src/presentation/hooks/useGestionMisViajes';
import type { useServiciosMisViajes } from '../src/presentation/hooks/useServiciosMisViajes';

type Servicios = ReturnType<typeof useServiciosMisViajes>;

function crearViaje(overrides: Partial<ViajeDto> = {}): ViajeDto {
  return {
    id: 'viaje-1',
    conductor_id: 'conductor-1',
    conductor_nombre: 'Nicolás',
    fecha_salida: '2026-11-08T12:00:00.000Z',
    origen_tipo: 'lugar',
    origen: 'Córdoba',
    destino_tipo: 'lugar',
    destino: 'Rosario',
    asientos_totales: 4,
    asientos_disponibles: 3,
    precio_por_asiento: 10000,
    descripcion: '',
    acepta_paquetes: false,
    estado: 'publicado',
    asientos_no_disponibles: ['asiento-4'],
    asientos_ocupados_conductor: ['asiento-3'],
    ...overrides,
  };
}

function crearServicios(
  obtenerMisViajes: jest.Mock = jest.fn().mockResolvedValue([crearViaje()]),
  obtenerViaje: jest.Mock = jest.fn().mockImplementation(async (id: string) => crearViaje({ id })),
): Servicios {
  return {
    obtenerMisViajes,
    obtenerViaje,
    invalidarCache: jest.fn(),
    actualizarAsientos: jest.fn().mockImplementation(async (id, datos) => crearViaje({
      id,
      asientos_no_disponibles: datos.asientos_no_disponibles,
      asientos_ocupados_conductor: datos.asientos_ocupados_conductor,
    })),
    cancelarViaje: jest.fn().mockResolvedValue(undefined),
  } as unknown as Servicios;
}

describe('useGestionMisViajes', () => {
  it('carga el listado y deriva contadores de viajes activos y cerrados', async () => {
    const obtenerMisViajes = jest.fn().mockResolvedValue([
      crearViaje({ id: 'activo-1' }),
      crearViaje({ id: 'cerrado-1', estado: 'finalizado' }),
    ]);
    const servicios = crearServicios(obtenerMisViajes);
    const { result } = renderHook(() => useGestionMisViajes({
      servicios,
      activaPantalla: true,
    }));

    await waitFor(() => expect(result.current.cargando).toBe(false));

    expect(result.current.cantidadActivos).toBe(1);
    expect(result.current.cantidadCerrados).toBe(1);
    expect(result.current.viajesOrdenados.map(viaje => viaje.id)).toEqual([
      'activo-1',
      'cerrado-1',
    ]);
    expect(servicios.invalidarCache).toHaveBeenCalledTimes(1);
  });

  it('ordena primero las próximas salidas y deja fechas inválidas al final de cada grupo', async () => {
    const servicios = crearServicios(jest.fn().mockResolvedValue([
      crearViaje({ id: 'activo-invalido', fecha_salida: 'fecha-invalida' }),
      crearViaje({ id: 'cerrado-antiguo', estado: 'finalizado', fecha_salida: '2026-11-06T12:00:00.000Z' }),
      crearViaje({ id: 'activo-posterior', fecha_salida: '2026-11-10T12:00:00.000Z' }),
      crearViaje({ id: 'cerrado-invalido', estado: 'cancelado', fecha_salida: 'fecha-invalida' }),
      crearViaje({ id: 'activo-anterior', fecha_salida: '2026-11-07T12:00:00.000Z' }),
      crearViaje({ id: 'cerrado-reciente', estado: 'finalizado', fecha_salida: '2026-11-08T12:00:00.000Z' }),
    ]));
    const { result } = renderHook(() => useGestionMisViajes({
      servicios,
      activaPantalla: true,
    }));

    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.viajesOrdenados.map(viaje => viaje.id)).toEqual([
      'activo-anterior',
      'activo-posterior',
      'activo-invalido',
      'cerrado-reciente',
      'cerrado-antiguo',
      'cerrado-invalido',
    ]);
  });

  it('abre y guarda la administración de asientos sin reemplazar otros viajes', async () => {
    const viaje = crearViaje();
    const otroViaje = crearViaje({ id: 'viaje-2', origen: 'Rosario', destino: 'Santa Fe' });
    const servicios = crearServicios(jest.fn().mockResolvedValue([viaje, otroViaje]));
    const { result } = renderHook(() => useGestionMisViajes({
      servicios,
      activaPantalla: true,
    }));

    await waitFor(() => expect(result.current.viajes).toHaveLength(2));

    act(() => result.current.abrirGestionAsientos(viaje));
    await waitFor(() => expect(result.current.cargandoDetalleAsientos).toBe(false));
    expect(result.current.asientosNoDisponiblesBorrador).toEqual(['asiento-4']);
    expect(result.current.asientosOcupadosBorrador).toEqual(['asiento-3']);

    act(() => {
      result.current.setAsientosNoDisponiblesBorrador(['asiento-2']);
      result.current.setAsientosOcupadosBorrador(['asiento-1']);
    });

    await act(async () => {
      await result.current.guardarGestionAsientos();
    });

    expect(servicios.actualizarAsientos).toHaveBeenCalledWith('viaje-1', {
      asientos_no_disponibles: ['asiento-2'],
      asientos_ocupados_conductor: ['asiento-1'],
    });
    expect(result.current.viajeAsientos).toBeNull();
    expect(result.current.viajes.find(item => item.id === 'viaje-1')).toMatchObject({
      asientos_no_disponibles: ['asiento-2'],
      asientos_ocupados_conductor: ['asiento-1'],
    });
    expect(result.current.viajes.find(item => item.id === 'viaje-2')).toEqual(otroViaje);
  });


  it('usa el plano y los estados del detalle actualizado, no los del listado resumido', async () => {
    const planoListado = [
      { id: 'asiento-antiguo', etiqueta: 'Trasero', rol: 'pasajero' as const, x: 10, y: 70, width: 22, height: 15 },
    ];
    const planoDetalle = [
      { id: 'asiento-actual', etiqueta: 'Trasero central', rol: 'pasajero' as const, x: 39, y: 72, width: 22, height: 15 },
    ];
    const viajeListado = crearViaje({
      layout_asientos: planoListado,
      asientos_no_disponibles: ['asiento-antiguo'],
    });
    const viajeDetalle = crearViaje({
      layout_asientos: planoDetalle,
      asientos_no_disponibles: ['asiento-actual'],
      asientos_ocupados_conductor: ['asiento-ocupado'],
      vehiculo_marca_modelo: 'Renault Kangoo',
      tipo_vehiculo: 'trafic',
    });
    const obtenerMisViajes = jest.fn().mockResolvedValue([viajeListado]);
    const obtenerViaje = jest.fn().mockResolvedValue(viajeDetalle);
    const servicios = crearServicios(obtenerMisViajes, obtenerViaje);
    const { result } = renderHook(() => useGestionMisViajes({
      servicios,
      activaPantalla: true,
    }));

    await waitFor(() => expect(result.current.viajes).toHaveLength(1));
    act(() => result.current.abrirGestionAsientos(viajeListado));
    await waitFor(() => expect(result.current.cargandoDetalleAsientos).toBe(false));

    expect(obtenerViaje).toHaveBeenCalledWith('viaje-1');
    expect(result.current.viajeAsientos?.layout_asientos).toEqual(planoDetalle);
    expect(result.current.viajeAsientos?.vehiculo_marca_modelo).toBe('Renault Kangoo');
    expect(result.current.asientosNoDisponiblesBorrador).toEqual(['asiento-actual']);
    expect(result.current.asientosOcupadosBorrador).toEqual(['asiento-ocupado']);
    expect(result.current.viajes[0].layout_asientos).toEqual(planoDetalle);
  });

  it('permite reintentar cuando no se puede obtener el plano actualizado', async () => {
    const obtenerViaje = jest.fn()
      .mockRejectedValueOnce(new Error('Sin conexión'))
      .mockResolvedValueOnce(crearViaje({ layout_asientos: [
        { id: 'asiento-fresco', etiqueta: 'Trasero', rol: 'pasajero', x: 20, y: 70, width: 22, height: 15 },
      ] }));
    const servicios = crearServicios(
      jest.fn().mockResolvedValue([crearViaje()]),
      obtenerViaje,
    );
    const { result } = renderHook(() => useGestionMisViajes({
      servicios,
      activaPantalla: true,
    }));

    await waitFor(() => expect(result.current.viajes).toHaveLength(1));
    act(() => result.current.abrirGestionAsientos(result.current.viajes[0]));
    await waitFor(() => expect(result.current.errorCargaAsientos).toBe('Sin conexión'));

    act(() => result.current.reintentarCargaAsientos());
    await waitFor(() => expect(result.current.cargandoDetalleAsientos).toBe(false));
    expect(result.current.errorCargaAsientos).toBeNull();
    expect(result.current.viajeAsientos?.layout_asientos?.[0]?.id).toBe('asiento-fresco');
    expect(obtenerViaje).toHaveBeenCalledTimes(2);
  });

  it('descarta la respuesta del plano si el modal se cerró durante la consulta', async () => {
    const control = { resolver: null as ((viaje: ViajeDto) => void) | null };
    const obtenerViaje = jest.fn(() => new Promise<ViajeDto>(resolve => { control.resolver = resolve; }));
    const servicios = crearServicios(
      jest.fn().mockResolvedValue([crearViaje()]),
      obtenerViaje as jest.Mock,
    );
    const { result } = renderHook(() => useGestionMisViajes({
      servicios,
      activaPantalla: true,
    }));

    await waitFor(() => expect(result.current.viajes).toHaveLength(1));
    act(() => result.current.abrirGestionAsientos(result.current.viajes[0]));
    expect(result.current.cargandoDetalleAsientos).toBe(true);

    act(() => result.current.cerrarGestionAsientos());
    await act(async () => {
      control.resolver?.(crearViaje({ layout_asientos: [
        { id: 'asiento-tardio', etiqueta: 'Trasero', rol: 'pasajero', x: 20, y: 70, width: 22, height: 15 },
      ] }));
    });

    expect(result.current.viajeAsientos).toBeNull();
    expect(result.current.cargandoDetalleAsientos).toBe(false);
  });

  it('ignora toques repetidos mientras se procesa una cancelación', async () => {
    const control = { liberar: null as (() => void) | null };
    const cancelarViaje = jest.fn(() => new Promise<void>(resolve => {
      control.liberar = resolve;
    }));
    const servicios = {
      ...crearServicios(jest.fn().mockResolvedValue([crearViaje()])),
      cancelarViaje,
    } as unknown as Servicios;
    const { result } = renderHook(() => useGestionMisViajes({
      servicios,
      activaPantalla: true,
    }));

    await waitFor(() => expect(result.current.viajes).toHaveLength(1));
    act(() => result.current.confirmarCancelacion(result.current.viajes[0]));
    act(() => {
      void result.current.ejecutarCancelacion();
      void result.current.ejecutarCancelacion();
    });

    expect(cancelarViaje).toHaveBeenCalledTimes(1);
    expect(result.current.cancelandoViaje).toBe(true);

    await act(async () => {
      control.liberar?.();
    });
    expect(result.current.cancelandoViaje).toBe(false);
  });

  it('cancela un viaje y limpia el diálogo luego de confirmar', async () => {
    const viaje = crearViaje();
    const servicios = crearServicios(jest.fn().mockResolvedValue([viaje]));
    const { result } = renderHook(() => useGestionMisViajes({
      servicios,
      activaPantalla: true,
    }));

    await waitFor(() => expect(result.current.viajes).toHaveLength(1));
    act(() => result.current.confirmarCancelacion(viaje));

    await act(async () => {
      await result.current.ejecutarCancelacion();
    });

    expect(servicios.cancelarViaje).toHaveBeenCalledWith('viaje-1');
    expect(result.current.viajeCancelando).toBeNull();
    expect(result.current.cancelandoViaje).toBe(false);
  });

  it('recorre páginas de viajes sin duplicar registros y conserva el orden operativo', async () => {
    const obtenerMisViajesPagina = jest.fn()
      .mockResolvedValueOnce({
        viajes: [
          crearViaje({ id: 'activo-a', fecha_salida: '2026-12-10T10:00:00.000Z' }),
          crearViaje({ id: 'activo-b', fecha_salida: '2026-12-11T10:00:00.000Z' }),
        ],
        siguienteCursor: 'cursor-2',
      })
      .mockResolvedValueOnce({
        viajes: [
          crearViaje({ id: 'activo-b', fecha_salida: '2026-12-11T10:00:00.000Z' }),
          crearViaje({ id: 'cerrado-a', estado: 'finalizado', fecha_salida: '2026-12-09T10:00:00.000Z' }),
        ],
        siguienteCursor: null,
      });
    const servicios = {
      ...crearServicios(),
      obtenerMisViajesPagina,
    } as unknown as Servicios;
    const { result } = renderHook(() => useGestionMisViajes({
      servicios,
      activaPantalla: true,
    }));

    await waitFor(() => expect(result.current.hayMas).toBe(true));
    expect(result.current.viajesOrdenados.map(viaje => viaje.id)).toEqual([
      'activo-a', 'activo-b',
    ]);

    await act(async () => { await result.current.cargarMas(); });

    expect(obtenerMisViajesPagina).toHaveBeenNthCalledWith(1, null, 30);
    expect(obtenerMisViajesPagina).toHaveBeenNthCalledWith(2, 'cursor-2', 30);
    expect(result.current.viajes.map(viaje => viaje.id)).toHaveLength(3);
    expect(result.current.viajesOrdenados.map(viaje => viaje.id)).toEqual([
      'activo-a', 'activo-b', 'cerrado-a',
    ]);
    expect(result.current.hayMas).toBe(false);
    expect(result.current.cargandoMas).toBe(false);
  });

  it('evita consultas simultáneas para la misma página del conductor', async () => {
    let resolver!: (pagina: { viajes: ViajeDto[]; siguienteCursor: string | null }) => void;
    const paginaPendiente = new Promise<{ viajes: ViajeDto[]; siguienteCursor: string | null }>(resolve => {
      resolver = resolve;
    });
    const obtenerMisViajesPagina = jest.fn()
      .mockResolvedValueOnce({
        viajes: [crearViaje({ id: 'activo-a' })],
        siguienteCursor: 'cursor-2',
      })
      .mockReturnValueOnce(paginaPendiente);
    const servicios = {
      ...crearServicios(),
      obtenerMisViajesPagina,
    } as unknown as Servicios;
    const { result } = renderHook(() => useGestionMisViajes({
      servicios,
      activaPantalla: true,
    }));

    await waitFor(() => expect(result.current.hayMas).toBe(true));
    let primera!: Promise<void>;
    let segunda!: Promise<void>;
    act(() => {
      primera = result.current.cargarMas();
      segunda = result.current.cargarMas();
    });
    expect(obtenerMisViajesPagina).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolver({
        viajes: [crearViaje({ id: 'activo-b' })],
        siguienteCursor: null,
      });
      await Promise.all([primera, segunda]);
    });
    expect(result.current.viajes.map(viaje => viaje.id)).toEqual(['activo-a', 'activo-b']);
  });

  it('mantiene los viajes visibles y permite reintentar una página fallida', async () => {
    const obtenerMisViajesPagina = jest.fn()
      .mockResolvedValueOnce({
        viajes: [crearViaje({ id: 'activo-a' })],
        siguienteCursor: 'cursor-2',
      })
      .mockRejectedValueOnce(new Error('Sin conexión'))
      .mockResolvedValueOnce({
        viajes: [crearViaje({ id: 'activo-b' })],
        siguienteCursor: null,
      });
    const servicios = {
      ...crearServicios(),
      obtenerMisViajesPagina,
    } as unknown as Servicios;
    const { result } = renderHook(() => useGestionMisViajes({
      servicios,
      activaPantalla: true,
    }));

    await waitFor(() => expect(result.current.hayMas).toBe(true));
    await act(async () => { await result.current.cargarMas(); });

    expect(result.current.error).toBe('Sin conexión');
    expect(result.current.viajes.map(viaje => viaje.id)).toEqual(['activo-a']);
    expect(result.current.hayMas).toBe(true);

    await act(async () => { await result.current.cargarMas(); });
    expect(result.current.viajes.map(viaje => viaje.id)).toEqual(['activo-a', 'activo-b']);
    expect(result.current.error).toBeNull();
    expect(result.current.hayMas).toBe(false);
  });


  it('descarta una página vieja si una recarga nueva reemplaza el historial', async () => {
    let resolverPagina: ((pagina: { viajes: ViajeDto[]; siguienteCursor: string | null }) => void) | null = null;
    const paginaAntigua = new Promise<{ viajes: ViajeDto[]; siguienteCursor: string | null }>(resolve => {
      resolverPagina = resolve;
    });
    const obtenerMisViajesPagina = jest.fn()
      .mockResolvedValueOnce({
        viajes: [crearViaje({ id: 'activo-inicial' })],
        siguienteCursor: 'cursor-antiguo',
      })
      .mockReturnValueOnce(paginaAntigua)
      .mockResolvedValueOnce({
        viajes: [crearViaje({ id: 'activo-recargado' })],
        siguienteCursor: 'cursor-nuevo',
      });
    const servicios = {
      ...crearServicios(),
      obtenerMisViajesPagina,
    } as unknown as Servicios;
    const { result } = renderHook(() => useGestionMisViajes({
      servicios,
      activaPantalla: true,
    }));

    await waitFor(() => expect(result.current.hayMas).toBe(true));
    let paginaEnCurso!: Promise<void>;
    act(() => { paginaEnCurso = result.current.cargarMas(); });
    await waitFor(() => expect(result.current.cargandoMas).toBe(true));

    await act(async () => { await result.current.consultar(); });
    expect(result.current.viajes.map(viaje => viaje.id)).toEqual(['activo-recargado']);

    await act(async () => {
      resolverPagina?.({
        viajes: [crearViaje({ id: 'activo-antiguo-tardio' })],
        siguienteCursor: null,
      });
      await paginaEnCurso;
    });

    expect(result.current.viajes.map(viaje => viaje.id)).toEqual(['activo-recargado']);
    expect(result.current.hayMas).toBe(true);
    expect(result.current.cargandoMas).toBe(false);
  });

});
