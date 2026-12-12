// Archivo: mobile/__tests__/usePasajerosReserva.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { usePasajerosReserva } from '../src/presentation/hooks/usePasajerosReserva';

describe('usePasajerosReserva', () => {
  const opciones = {
    usuario: null,
    metodoPagoPreferido: 'efectivo' as const,
    setMetodoPagoPreferido: jest.fn(),
    metodosPagoDisponibles: ['efectivo', 'transferencia', 'mercadopago'],
    mostrarErrorValidacion: jest.fn(),
  };

  it('aplica el método elegido a todos los asientos cuando el modo compartido está activo', () => {
    const { result } = renderHook(() => usePasajerosReserva(opciones));

    act(() => {
      result.current.setPasajerosReserva([
        result.current.crearBorradorPasajero(0),
        result.current.crearBorradorPasajero(1),
      ]);
    });

    act(() => result.current.cambiarMetodoPagoPasajero(0, 'mercadopago', true));

    expect(result.current.pasajerosReserva.map(p => p.metodoPago)).toEqual([
      'mercadopago',
      'mercadopago',
    ]);
  });

  it('actualiza solo el pasajero seleccionado y conserva el método preferido', () => {
    const setMetodoPagoPreferido = jest.fn();
    const { result } = renderHook(() => usePasajerosReserva({
      ...opciones,
      setMetodoPagoPreferido,
    }));

    act(() => {
      result.current.setPasajerosReserva([
        result.current.crearBorradorPasajero(0),
        result.current.crearBorradorPasajero(1),
      ]);
    });

    act(() => result.current.cambiarMetodoPagoPasajero(1, 'transferencia', false));

    expect(result.current.pasajerosReserva.map(p => p.metodoPago)).toEqual([
      'efectivo',
      'transferencia',
    ]);
    expect(setMetodoPagoPreferido).toHaveBeenCalledWith('transferencia');
  });

  it('permite desmarcar el método activo sin cambiar los demás pasajeros', () => {
    const { result } = renderHook(() => usePasajerosReserva(opciones));

    act(() => {
      result.current.setPasajerosReserva([
        { ...result.current.crearBorradorPasajero(0), metodoPago: 'mercadopago' },
        { ...result.current.crearBorradorPasajero(1), metodoPago: 'transferencia' },
      ]);
    });

    act(() => result.current.cambiarMetodoPagoPasajero(0, 'mercadopago', true));

    expect(result.current.pasajerosReserva.map(p => p.metodoPago)).toEqual([
      null,
      'transferencia',
    ]);
  });
});
