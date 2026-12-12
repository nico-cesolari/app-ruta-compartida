// Archivo: mobile/__tests__/usePaquetesRecibidos.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { usePaquetesRecibidos } from '../src/modules/paquetes/presentation/usePaquetesRecibidos';
import type { PackageRequest } from '../src/modules/paquetes/domain/PackageRequest';

const paquete: PackageRequest = {
  id: 'paquete-1',
  viajeId: 'viaje-1',
  viajeResumen: 'Leones → Córdoba',
  descripcion: 'Caja',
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

describe('usePaquetesRecibidos: paginación de conductor', () => {
  it('carga páginas siguientes sin duplicados', async () => {
    const servicios = {
      obtenerRecibidos: jest.fn().mockResolvedValue([]),
      obtenerRecibidosPagina: jest.fn()
        .mockResolvedValueOnce({
          paquetes: [paquete],
          siguienteCursor: 'cursor-2',
        })
        .mockResolvedValueOnce({
          paquetes: [paquete, { ...paquete, id: 'paquete-2' }],
          siguienteCursor: null,
        }),
    };
    const { result } = renderHook(() => usePaquetesRecibidos(servicios));

    await waitFor(() => expect(result.current.hayMas).toBe(true));
    await act(async () => { await result.current.cargarMas(); });

    expect(servicios.obtenerRecibidosPagina).toHaveBeenNthCalledWith(1, null, 30);
    expect(servicios.obtenerRecibidosPagina).toHaveBeenNthCalledWith(2, 'cursor-2', 30);
    expect(result.current.paquetes.map(item => item.id)).toEqual(['paquete-1', 'paquete-2']);
    expect(result.current.hayMas).toBe(false);
  });

  it('invalida el cursor al recibir una lista actualizada por una transición', async () => {
    const servicios = {
      obtenerRecibidos: jest.fn().mockResolvedValue([]),
      obtenerRecibidosPagina: jest.fn().mockResolvedValue({
        paquetes: [paquete],
        siguienteCursor: 'cursor-2',
      }),
    };
    const { result } = renderHook(() => usePaquetesRecibidos(servicios));
    await waitFor(() => expect(result.current.hayMas).toBe(true));

    act(() => {
      result.current.setPaquetes([{ ...paquete, estado: 'aceptado' }]);
    });

    expect(result.current.paquetes[0].estado).toBe('aceptado');
    expect(result.current.hayMas).toBe(false);
    await act(async () => { await result.current.cargarMas(); });
    expect(servicios.obtenerRecibidosPagina).toHaveBeenCalledTimes(1);
  });

  it('mantiene una página disponible para reintentar después de un error', async () => {
    const servicios = {
      obtenerRecibidos: jest.fn().mockResolvedValue([]),
      obtenerRecibidosPagina: jest.fn()
        .mockResolvedValueOnce({ paquetes: [paquete], siguienteCursor: 'cursor-2' })
        .mockRejectedValueOnce(new Error('Sin conexión'))
        .mockResolvedValueOnce({ paquetes: [{ ...paquete, id: 'paquete-2' }], siguienteCursor: null }),
    };
    const { result } = renderHook(() => usePaquetesRecibidos(servicios));
    await waitFor(() => expect(result.current.hayMas).toBe(true));

    await act(async () => { await result.current.cargarMas(); });
    expect(result.current.error).toBe('Sin conexión');
    expect(result.current.paquetes).toEqual([paquete]);
    expect(result.current.hayMas).toBe(true);

    await act(async () => { await result.current.cargarMas(); });
    expect(result.current.paquetes.map(item => item.id)).toEqual(['paquete-1', 'paquete-2']);
    expect(result.current.error).toBeNull();
  });

  it('actualiza un envío puntual sin descartar el cursor de la bandeja', async () => {
    const servicios = {
      obtenerRecibidos: jest.fn().mockResolvedValue([]),
      obtenerRecibidosPagina: jest.fn()
        .mockResolvedValueOnce({ paquetes: [paquete], siguienteCursor: 'cursor-2' })
        .mockResolvedValueOnce({ paquetes: [{ ...paquete, id: 'paquete-2' }], siguienteCursor: null }),
    };
    const { result } = renderHook(() => usePaquetesRecibidos(servicios));
    await waitFor(() => expect(result.current.hayMas).toBe(true));

    act(() => {
      result.current.actualizarPaquete({ ...paquete, estado: 'aceptado' });
    });

    expect(result.current.paquetes[0].estado).toBe('aceptado');
    expect(result.current.hayMas).toBe(true);
    await act(async () => { await result.current.cargarMas(); });
    expect(servicios.obtenerRecibidosPagina).toHaveBeenNthCalledWith(2, 'cursor-2', 30);
    expect(result.current.paquetes.map(item => item.id)).toEqual(['paquete-1', 'paquete-2']);
  });

});
