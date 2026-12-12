// Archivo: mobile/__tests__/usePaquetes.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { usePaquetes } from '../src/modules/paquetes/presentation/usePaquetes';
import type { PackageRequest } from '../src/modules/paquetes/domain/PackageRequest';

const paquete: PackageRequest = {
  id: 'paquete-1',
  viajeId: 'viaje-1',
  viajeResumen: 'Villa María → Córdoba',
  descripcion: 'Caja con libros',
  tamano: 'chico',
  pesoKg: 2,
  destinatario: 'Ana',
  telefonoDestinatario: '3510000000',
  estado: 'pendiente',
  creado: 1,
  senaSeguridad: 1000,
  estadoPagoSena: 'pagada',
  metodoPagoSena: 'mercadopago',
};

function promesaDiferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

describe('usePaquetes: concurrencia y ciclo de vida', () => {
  it('carga el catálogo y evita cancelar dos veces la misma solicitud', async () => {
    const cancelacion = promesaDiferida<PackageRequest[]>();
    const servicios = {
      obtenerMios: jest.fn().mockResolvedValue([paquete]),
      cancelar: jest.fn().mockReturnValue(cancelacion.promesa),
    };
    const { result } = renderHook(() => usePaquetes(servicios));
    await waitFor(() => expect(result.current.paquetes).toEqual([paquete]));

    let primeraCancelacion!: Promise<void>;
    act(() => {
      primeraCancelacion = result.current.cancelar('paquete-1');
      void result.current.cancelar('paquete-1');
    });
    expect(servicios.cancelar).toHaveBeenCalledTimes(1);

    await act(async () => {
      cancelacion.resolver([]);
      await primeraCancelacion;
    });
    expect(result.current.paquetes).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('vuelve a sincronizar después de una recarga que se adelanta a una cancelación', async () => {
    const listadoIntermedio = promesaDiferida<PackageRequest[]>();
    const cancelacion = promesaDiferida<PackageRequest[]>();
    const servicios = {
      obtenerMios: jest.fn()
        .mockResolvedValueOnce([paquete])
        .mockReturnValueOnce(listadoIntermedio.promesa)
        .mockResolvedValueOnce([]),
      cancelar: jest.fn().mockReturnValue(cancelacion.promesa),
    };
    const { result } = renderHook(() => usePaquetes(servicios));
    await waitFor(() => expect(result.current.paquetes).toEqual([paquete]));

    let cancelar!: Promise<void>;
    let recargar!: Promise<void>;
    act(() => {
      cancelar = result.current.cancelar('paquete-1');
      recargar = result.current.recargar();
    });

    await act(async () => {
      listadoIntermedio.resolver([paquete]);
      await recargar;
    });
    expect(result.current.paquetes).toEqual([paquete]);

    await act(async () => {
      cancelacion.resolver([]);
      await cancelar;
    });
    await waitFor(() => expect(result.current.paquetes).toEqual([]));
    expect(servicios.obtenerMios).toHaveBeenCalledTimes(3);
  });

  it('carga las siguientes páginas sin duplicar paquetes', async () => {
    const paginaInicial = promesaDiferida<{
      paquetes: PackageRequest[];
      siguienteCursor: string | null;
    }>();
    const servicios = {
      obtenerMios: jest.fn().mockResolvedValue([]),
      obtenerMiosPagina: jest.fn()
        .mockReturnValueOnce(paginaInicial.promesa)
        .mockResolvedValueOnce({
          paquetes: [{ ...paquete, id: 'paquete-2' }, { ...paquete, id: 'paquete-3' }],
          siguienteCursor: null,
        }),
      cancelar: jest.fn().mockResolvedValue([]),
    };
    const { result } = renderHook(() => usePaquetes(servicios));

    await act(async () => {
      paginaInicial.resolver({
        paquetes: [paquete, { ...paquete, id: 'paquete-2' }],
        siguienteCursor: 'cursor-2',
      });
      await paginaInicial.promesa;
    });
    await waitFor(() => expect(result.current.hayMas).toBe(true));

    await act(async () => {
      await result.current.cargarMas();
    });

    expect(servicios.obtenerMiosPagina).toHaveBeenNthCalledWith(1, null, 30);
    expect(servicios.obtenerMiosPagina).toHaveBeenNthCalledWith(2, 'cursor-2', 30);
    expect(result.current.paquetes.map(item => item.id)).toEqual([
      'paquete-1', 'paquete-2', 'paquete-3',
    ]);
    expect(result.current.hayMas).toBe(false);
    expect(result.current.cargandoMas).toBe(false);
  });

  it('evita dos solicitudes simultáneas para la misma página', async () => {
    const primeraPagina = promesaDiferida<{
      paquetes: PackageRequest[];
      siguienteCursor: string | null;
    }>();
    const paginaSiguiente = promesaDiferida<{
      paquetes: PackageRequest[];
      siguienteCursor: string | null;
    }>();
    const servicios = {
      obtenerMios: jest.fn().mockResolvedValue([]),
      obtenerMiosPagina: jest.fn()
        .mockReturnValueOnce(primeraPagina.promesa)
        .mockReturnValueOnce(paginaSiguiente.promesa),
      cancelar: jest.fn().mockResolvedValue([]),
    };
    const { result } = renderHook(() => usePaquetes(servicios));

    await act(async () => {
      primeraPagina.resolver({ paquetes: [paquete], siguienteCursor: 'cursor-2' });
      await primeraPagina.promesa;
    });
    await waitFor(() => expect(result.current.hayMas).toBe(true));

    let primera!: Promise<void>;
    let segunda!: Promise<void>;
    act(() => {
      primera = result.current.cargarMas();
      segunda = result.current.cargarMas();
    });
    expect(servicios.obtenerMiosPagina).toHaveBeenCalledTimes(2);

    await act(async () => {
      paginaSiguiente.resolver({ paquetes: [{ ...paquete, id: 'paquete-2' }], siguienteCursor: null });
      await Promise.all([primera, segunda]);
    });
    expect(result.current.paquetes).toHaveLength(2);
  });

  it('conserva los paquetes visibles si falla la página siguiente y permite reintentar', async () => {
    const servicios = {
      obtenerMios: jest.fn().mockResolvedValue([]),
      obtenerMiosPagina: jest.fn()
        .mockResolvedValueOnce({ paquetes: [paquete], siguienteCursor: 'cursor-2' })
        .mockRejectedValueOnce(new Error('Sin conexión'))
        .mockResolvedValueOnce({ paquetes: [{ ...paquete, id: 'paquete-2' }], siguienteCursor: null }),
      cancelar: jest.fn().mockResolvedValue([]),
    };
    const { result } = renderHook(() => usePaquetes(servicios));
    await waitFor(() => expect(result.current.hayMas).toBe(true));

    await act(async () => { await result.current.cargarMas(); });
    expect(result.current.paquetes).toEqual([paquete]);
    expect(result.current.hayMas).toBe(true);
    expect(result.current.error).toBe('Sin conexión');

    await act(async () => { await result.current.cargarMas(); });
    expect(result.current.paquetes.map(item => item.id)).toEqual(['paquete-1', 'paquete-2']);
    expect(result.current.error).toBeNull();
  });


  it('expone checkout y consulta autoritativa del estado de la seña', async () => {
    const checkout = {
      preferenceId: 'pref-1',
      initPoint: 'https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=pref-1',
      senaSeguridad: 1000,
      moneda: 'ARS',
    };
    const estado = {
      paqueteId: 'paquete-1',
      estado: 'pendiente',
      estadoPagoSena: 'pagada' as const,
      senaSeguridad: 1000,
      metodoPagoSena: 'mercadopago',
    };
    const servicios = {
      obtenerMios: jest.fn().mockResolvedValue([paquete]),
      cancelar: jest.fn().mockResolvedValue([]),
      iniciarCheckoutSena: jest.fn().mockResolvedValue(checkout),
      consultarEstadoSena: jest.fn().mockResolvedValue(estado),
    };
    const { result } = renderHook(() => usePaquetes(servicios));

    await waitFor(() => expect(result.current.paquetes).toEqual([paquete]));
    await expect(result.current.iniciarCheckoutSena?.('paquete-1')).resolves.toEqual(checkout);
    await expect(result.current.consultarEstadoSena?.('paquete-1')).resolves.toEqual(estado);
    expect(servicios.iniciarCheckoutSena).toHaveBeenCalledWith('paquete-1');
    expect(servicios.consultarEstadoSena).toHaveBeenCalledWith('paquete-1');
  });

  it('cancela un paquete individual y conserva el cursor del historial', async () => {
    const cancelado = { ...paquete, estado: 'cancelado' as const };
    const servicios = {
      obtenerMios: jest.fn().mockResolvedValue([]),
      obtenerMiosPagina: jest.fn()
        .mockResolvedValueOnce({ paquetes: [paquete], siguienteCursor: 'cursor-2' })
        .mockResolvedValueOnce({ paquetes: [{ ...paquete, id: 'paquete-2' }], siguienteCursor: null }),
      cancelar: jest.fn().mockResolvedValue([]),
      cancelarIndividual: jest.fn().mockResolvedValue(cancelado),
    };
    const { result } = renderHook(() => usePaquetes(servicios));
    await waitFor(() => expect(result.current.hayMas).toBe(true));

    await act(async () => { await result.current.cancelar('paquete-1'); });

    expect(result.current.paquetes[0].estado).toBe('cancelado');
    expect(result.current.hayMas).toBe(true);
    expect(servicios.cancelar).not.toHaveBeenCalled();

    await act(async () => { await result.current.cargarMas(); });
    expect(servicios.obtenerMiosPagina).toHaveBeenNthCalledWith(2, 'cursor-2', 30);
    expect(result.current.paquetes.map(item => item.id)).toEqual(['paquete-1', 'paquete-2']);
  });

});
