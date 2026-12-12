// Archivo: mobile/__tests__/useRides.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { Ride } from '../src/modules/viajes';
import { useRides, type ServiciosCargaViajes } from '../src/modules/viajes';
import { AppError } from '../src/core/errors/AppError';

const obtenerDisponibles = jest.fn();
const invalidarCache = jest.fn();
const servicios: ServiciosCargaViajes = { obtenerDisponibles, invalidarCache };

function crearViaje(id: string): Ride {
  return {
    id,
    conductor: 'Conductor',
    origen: 'Villa María',
    destino: 'Córdoba',
    salida: 'Mañana · 10:00',
    fechaSalidaISO: '2026-11-01T10:00:00-03:00',
    asientosLibres: 2,
    precio: 2500,
    aceptaPaquetes: false,
    pesoMaximoKg: 0,
    valoracion: 4.8,
  };
}

function promesaDiferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

describe('useRides: concurrencia y ciclo de vida', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    obtenerDisponibles.mockResolvedValue([]);
  });

  it('acumula páginas, elimina duplicados y libera el cursor al terminar', async () => {
    const obtenerDisponiblesPagina = jest.fn()
      .mockResolvedValueOnce({
        viajes: [crearViaje('viaje-1')],
        siguienteCursor: 'cursor-segundo',
      })
      .mockResolvedValueOnce({
        viajes: [crearViaje('viaje-2'), crearViaje('viaje-1')],
        siguienteCursor: null,
      });
    const serviciosPaginados: ServiciosCargaViajes = {
      ...servicios,
      obtenerDisponiblesPagina,
    };
    const { result } = renderHook(() => useRides(serviciosPaginados, {
      invalidarCacheAlMontar: false,
    }));

    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.viajes.map(viaje => viaje.id)).toEqual(['viaje-1']);
    expect(result.current.hayMas).toBe(true);

    let seCargoLaPagina = false;
    await act(async () => {
      seCargoLaPagina = await result.current.cargarMas();
    });

    expect(seCargoLaPagina).toBe(true);
    expect(obtenerDisponiblesPagina).toHaveBeenNthCalledWith(
      1, {}, null, 30, expect.any(AbortSignal),
    );
    expect(obtenerDisponiblesPagina).toHaveBeenNthCalledWith(
      2, {}, 'cursor-segundo', 30, expect.any(AbortSignal),
    );
    expect(result.current.viajes.map(viaje => viaje.id)).toEqual(['viaje-1', 'viaje-2']);
    expect(result.current.hayMas).toBe(false);
    expect(result.current.cargandoMas).toBe(false);
  });

  it('consulta vehículos con plazas parciales cuando se buscan varios pasajeros', async () => {
    const viajeDosLugares = { ...crearViaje('auto-2'), asientosLibres: 2 };
    const viajeUnLugar = { ...crearViaje('auto-1'), asientosLibres: 1 };
    const obtenerDisponiblesPagina = jest.fn()
      .mockResolvedValueOnce({ viajes: [viajeDosLugares, viajeUnLugar], siguienteCursor: 'cursor-candidatos' })
      .mockResolvedValueOnce({ viajes: [crearViaje('auto-3')], siguienteCursor: null });
    const { result } = renderHook(() => useRides({
      ...servicios, obtenerDisponiblesPagina,
    }, { cargarAlMontar: false, invalidarCacheAlMontar: false }));

    await act(async () => {
      await result.current.recargar({
        origen: 'Villa María', destino: 'Córdoba', asientos_minimos: 3,
      });
    });

    expect(obtenerDisponiblesPagina).toHaveBeenNthCalledWith(
      1, { origen: 'Villa María', destino: 'Córdoba' }, null, 200, expect.any(AbortSignal),
    );
    expect(result.current.viajes.map(viaje => viaje.id)).toEqual(['auto-2', 'auto-1']);
    expect(result.current.hayMas).toBe(true);

    await act(async () => { await result.current.cargarMas(); });
    expect(obtenerDisponiblesPagina).toHaveBeenNthCalledWith(
      2, { origen: 'Villa María', destino: 'Córdoba' }, 'cursor-candidatos', 200, expect.any(AbortSignal),
    );
  });

  it('informa cuando no quedan páginas para cargar', async () => {
    const obtenerDisponiblesPagina = jest.fn().mockResolvedValue({
      viajes: [crearViaje('viaje-1')],
      siguienteCursor: null,
    });
    const { result } = renderHook(() => useRides({
      ...servicios,
      obtenerDisponiblesPagina,
    }, { invalidarCacheAlMontar: false }));

    await waitFor(() => expect(result.current.cargando).toBe(false));

    await act(async () => {
      expect(await result.current.cargarMas()).toBe(false);
    });
    expect(obtenerDisponiblesPagina).toHaveBeenCalledTimes(1);
  });

  it('permite que la pantalla propietaria del foco controle la primera carga', async () => {
    const { result } = renderHook(() => useRides(servicios, { cargarAlMontar: false }));

    expect(obtenerDisponibles).not.toHaveBeenCalled();
    expect(result.current.cargando).toBe(true);

    await act(async () => {
      await result.current.recargar({}, true);
    });

    expect(obtenerDisponibles).toHaveBeenCalledTimes(1);
    expect(invalidarCache).toHaveBeenCalledTimes(1);
    expect(result.current.cargando).toBe(false);
  });

  it('cancela la consulta anterior y conserva la respuesta más reciente', async () => {
    const { result } = renderHook(() => useRides(servicios, { invalidarCacheAlMontar: false }));
    await waitFor(() => expect(result.current.cargando).toBe(false));

    const respuestaAnterior = promesaDiferida<Ride[]>();
    const respuestaNueva = promesaDiferida<Ride[]>();
    const senales: AbortSignal[] = [];
    obtenerDisponibles
      .mockImplementationOnce((_filtros: unknown, signal: AbortSignal) => {
        senales.push(signal);
        return respuestaAnterior.promesa;
      })
      .mockImplementationOnce((_filtros: unknown, signal: AbortSignal) => {
        senales.push(signal);
        return respuestaNueva.promesa;
      });

    let consultaAnterior!: Promise<void>;
    let consultaNueva!: Promise<void>;
    act(() => {
      consultaAnterior = result.current.recargar({});
      consultaNueva = result.current.recargar({});
    });

    expect(senales[0].aborted).toBe(true);
    expect(senales[1].aborted).toBe(false);

    await act(async () => {
      respuestaNueva.resolver([crearViaje('nuevo')]);
      await consultaNueva;
    });
    await act(async () => {
      respuestaAnterior.resolver([crearViaje('anterior')]);
      await consultaAnterior;
    });

    expect(result.current.viajes.map(viaje => viaje.id)).toEqual(['nuevo']);
    expect(result.current.error).toBeNull();
  });

  it('no reintenta errores de sesión o validación y conserva el mensaje útil', async () => {
    obtenerDisponibles.mockRejectedValueOnce(
      new AppError('Tu sesión venció. Iniciá sesión de nuevo.', 'NO_AUTORIZADO'),
    );
    const { result } = renderHook(() => useRides(servicios, { cargarAlMontar: false }));

    await act(async () => {
      await result.current.recargar({});
    });

    expect(obtenerDisponibles).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBe('Tu sesión venció. Iniciá sesión de nuevo.');
    expect(result.current.refrescando).toBe(false);
  });

  it('reintenta fallos transitorios y termina con los datos recuperados', async () => {
    jest.useFakeTimers();
    obtenerDisponibles
      .mockRejectedValueOnce(new AppError('Sin conexión', 'RED'))
      .mockRejectedValueOnce(new AppError('Servidor no disponible', 'SERVIDOR'))
      .mockResolvedValueOnce([crearViaje('recuperado')]);
    const { result } = renderHook(() => useRides(servicios, { cargarAlMontar: false }));

    try {
      await act(async () => {
        const consulta = result.current.recargar({});
        await jest.runAllTimersAsync();
        await consulta;
      });

      expect(obtenerDisponibles).toHaveBeenCalledTimes(3);
      expect(result.current.viajes.map(viaje => viaje.id)).toEqual(['recuperado']);
      expect(result.current.error).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('no vuelve a decidir disponibilidad ni vigencia que ya resuelve la API', async () => {
    const modoAnterior = process.env.EXPO_PUBLIC_SEED_MODE;
    process.env.EXPO_PUBLIC_SEED_MODE = '0';
    const viajeProcesado = {
      ...crearViaje('respuesta-api'),
      fechaSalidaISO: '2020-01-01T10:00:00-03:00',
      asientosLibres: 0,
      estado: 'cancelado',
    };
    obtenerDisponibles.mockResolvedValueOnce([viajeProcesado]);

    const { result } = renderHook(() => useRides(servicios, { invalidarCacheAlMontar: false }));

    try {
      await waitFor(() => expect(result.current.viajes).toEqual([viajeProcesado]));
    } finally {
      if (modoAnterior === undefined) delete process.env.EXPO_PUBLIC_SEED_MODE;
      else process.env.EXPO_PUBLIC_SEED_MODE = modoAnterior;
    }
  });

  it('cancela la petición pendiente al desmontar el hook', async () => {
    const { result, unmount } = renderHook(() => useRides(servicios, { invalidarCacheAlMontar: false }));
    await waitFor(() => expect(result.current.cargando).toBe(false));

    const respuesta = promesaDiferida<Ride[]>();
    let senal: AbortSignal | undefined;
    obtenerDisponibles.mockImplementationOnce((_filtros: unknown, signal: AbortSignal) => {
      senal = signal;
      return respuesta.promesa;
    });

    let consulta!: Promise<void>;
    act(() => {
      consulta = result.current.recargar({});
    });
    unmount();

    expect(senal?.aborted).toBe(true);
    await act(async () => {
      respuesta.resolver([crearViaje('desmontado')]);
      await consulta;
    });

    expect(result.current.viajes).toEqual([]);
  });
});
