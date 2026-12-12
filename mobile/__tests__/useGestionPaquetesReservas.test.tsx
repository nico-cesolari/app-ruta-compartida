// Archivo: mobile/__tests__/useGestionPaquetesReservas.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import type { PackageRequest } from '../src/domain/entities/PackageRequest';
import { useGestionPaquetesReservas } from '../src/modules/paquetes';

function crearOpciones(
  overrides: Partial<Parameters<typeof useGestionPaquetesReservas>[0]> = {},
) {
  return {
    iniciarCheckout: jest.fn().mockResolvedValue({ init_point: 'https://mercadopago.test/checkout' }),
    abrirUrl: jest.fn().mockResolvedValue(undefined),
    consultarEstadoSena: jest.fn().mockResolvedValue({ estado_pago_sena: 'pagada' as const }),
    actualizarEstadoRecibido: jest.fn().mockResolvedValue([]),
    actualizarPaquetes: jest.fn() as unknown as Parameters<typeof useGestionPaquetesReservas>[0]['actualizarPaquetes'],
    recargarPaquetes: jest.fn().mockResolvedValue(undefined),
    mostrarFeedback: jest.fn(),
    mostrarToast: jest.fn(),
    ...overrides,
  };
}

describe('useGestionPaquetesReservas', () => {
  it('abre el checkout generado por el servidor', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useGestionPaquetesReservas(opciones));

    await act(async () => result.current.pagarSena('paquete-1'));

    expect(opciones.iniciarCheckout).toHaveBeenCalledWith('paquete-1');
    expect(opciones.abrirUrl).toHaveBeenCalledWith('https://mercadopago.test/checkout');
    expect(opciones.mostrarFeedback).toHaveBeenCalledWith(
      'Checkout de Mercado Pago abierto',
      expect.stringContaining('la seña solo se marcará como abonada si el servidor confirma'),
    );
    expect(result.current.paquetesProcesando.has('paquete-1')).toBe(false);
  });

  it('actualiza el paquete recibido y confirma el mensaje adecuado', async () => {
    const paquetes = [{ id: 'paquete-1' }] as PackageRequest[];
    const opciones = crearOpciones({
      actualizarEstadoRecibido: jest.fn().mockResolvedValue(paquetes),
    });
    const { result } = renderHook(() => useGestionPaquetesReservas(opciones));

    await act(async () => result.current.cambiarEstadoPaqueteRecibido('paquete-1', 'aceptado'));

    expect(opciones.actualizarEstadoRecibido).toHaveBeenCalledWith('paquete-1', 'aceptado');
    expect(opciones.actualizarPaquetes).toHaveBeenCalledWith(paquetes);
    expect(opciones.mostrarToast).toHaveBeenCalledWith('Envío aceptado. Ya podés coordinar el traslado.');
  });

  it('solo informa la seña como pagada cuando lo confirma el servidor', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useGestionPaquetesReservas(opciones));

    await act(async () => result.current.verificarSena('paquete-1'));

    expect(opciones.consultarEstadoSena).toHaveBeenCalledWith('paquete-1');
    expect(opciones.recargarPaquetes).toHaveBeenCalledTimes(1);
    expect(opciones.mostrarToast).toHaveBeenCalledWith('Seña confirmada por Mercado Pago.');
  });

  it('informa cuando el pago sigue pendiente', async () => {
    const opciones = crearOpciones({
      consultarEstadoSena: jest.fn().mockResolvedValue({ estado_pago_sena: 'pendiente' }),
    });
    const { result } = renderHook(() => useGestionPaquetesReservas(opciones));

    await act(async () => result.current.verificarSena('paquete-1'));

    expect(opciones.mostrarFeedback).toHaveBeenCalledWith(
      'Pago todavía pendiente',
      expect.stringContaining('Aún no encontramos una seña aprobada'),
    );
  });

  it('evita ejecutar dos veces una operación simultánea para el mismo paquete', async () => {
    let liberar: (() => void) | undefined;
    const checkout = new Promise<{ init_point: string }>(resolve => {
      liberar = () => resolve({ init_point: 'https://mercadopago.test/checkout' });
    });
    const opciones = crearOpciones({ iniciarCheckout: jest.fn().mockReturnValue(checkout) });
    const { result } = renderHook(() => useGestionPaquetesReservas(opciones));

    let primera!: Promise<void>;
    act(() => { primera = result.current.pagarSena('paquete-1'); });
    await act(async () => { await result.current.pagarSena('paquete-1'); });
    expect(opciones.iniciarCheckout).toHaveBeenCalledTimes(1);

    await act(async () => { liberar?.(); await primera; });
    expect(result.current.paquetesProcesando.has('paquete-1')).toBe(false);
  });
  it('mantiene el estado de carga de varios paquetes en paralelo', async () => {
    const liberadores = new Map<string, (valor: { init_point: string }) => void>();
    const iniciarCheckout = jest.fn((id: string) => new Promise<{ init_point: string }>(resolve => {
      liberadores.set(id, resolve);
    }));
    const opciones = crearOpciones({ iniciarCheckout });
    const { result } = renderHook(() => useGestionPaquetesReservas(opciones));

    let primera!: Promise<void>;
    let segunda!: Promise<void>;
    act(() => {
      primera = result.current.pagarSena('paquete-1');
      segunda = result.current.pagarSena('paquete-2');
    });
    expect(result.current.paquetesProcesando.has('paquete-1')).toBe(true);
    expect(result.current.paquetesProcesando.has('paquete-2')).toBe(true);

    await act(async () => {
      liberadores.get('paquete-1')?.({ init_point: 'https://mercadopago.test/1' });
      liberadores.get('paquete-2')?.({ init_point: 'https://mercadopago.test/2' });
      await Promise.all([primera, segunda]);
    });
    expect(result.current.paquetesProcesando.size).toBe(0);
  });

  it('no actualiza estado ni muestra feedback después de desmontarse', async () => {
    let liberar: ((paquetes: PackageRequest[]) => void) | undefined;
    const pendiente = new Promise<PackageRequest[]>(resolve => { liberar = resolve; });
    const opciones = crearOpciones({
      actualizarEstadoRecibido: jest.fn().mockReturnValue(pendiente),
    });
    const { result, unmount } = renderHook(() => useGestionPaquetesReservas(opciones));

    let operacion!: Promise<void>;
    act(() => { operacion = result.current.cambiarEstadoPaqueteRecibido('paquete-1', 'aceptado'); });
    unmount();
    await act(async () => {
      liberar?.([]);
      await operacion;
    });

    expect(opciones.actualizarPaquetes).not.toHaveBeenCalled();
    expect(opciones.mostrarToast).not.toHaveBeenCalled();
    expect(opciones.mostrarFeedback).not.toHaveBeenCalled();
  });


  it('usa la respuesta individual para actualizar solo la tarjeta del envío', async () => {
    const actualizado = { id: 'paquete-1', estado: 'aceptado' } as PackageRequest;
    const actualizarPaqueteRecibido = jest.fn();
    const actualizarPaquetes = jest.fn() as unknown as Parameters<typeof useGestionPaquetesReservas>[0]['actualizarPaquetes'];
    const opciones = crearOpciones({
      actualizarEstadoRecibidoIndividual: jest.fn().mockResolvedValue(actualizado),
      actualizarPaqueteRecibido,
      actualizarPaquetes,
    });
    const { result } = renderHook(() => useGestionPaquetesReservas(opciones));

    await act(async () => {
      await result.current.cambiarEstadoPaqueteRecibido('paquete-1', 'aceptado');
    });

    expect(opciones.actualizarEstadoRecibidoIndividual).toHaveBeenCalledWith('paquete-1', 'aceptado');
    expect(actualizarPaqueteRecibido).toHaveBeenCalledWith(actualizado);
    expect(actualizarPaquetes).not.toHaveBeenCalled();
  });

});
