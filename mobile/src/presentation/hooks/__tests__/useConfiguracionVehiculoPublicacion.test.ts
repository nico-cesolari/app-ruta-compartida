// Archivo: mobile/src/presentation/hooks/__tests__/useConfiguracionVehiculoPublicacion.test.ts
import { act, renderHook } from '@testing-library/react-native';
import { useConfiguracionVehiculoPublicacion } from '../useConfiguracionVehiculoPublicacion';

describe('useConfiguracionVehiculoPublicacion', () => {
  it('elimina bloqueos de asientos que desaparecen al reducir la capacidad', () => {
    const { result } = renderHook(() => useConfiguracionVehiculoPublicacion());

    act(() => {
      result.current.setAsientosNoDisponibles(['rear_left', 'rear_middle']);
      result.current.setAsientosOcupadosConductor(['front_right', 'rear_right']);
    });
    expect(result.current.asientosNoDisponibles).toEqual(['rear_left', 'rear_middle']);
    expect(result.current.asientosOcupadosConductor).toEqual(['front_right', 'rear_right']);

    act(() => result.current.setAsientos('2'));
    expect(result.current.asientos).toBe('2');
    expect(result.current.asientosNoDisponibles).toEqual(['rear_middle']);
    expect(result.current.asientosOcupadosConductor).toEqual(['front_right']);
  });

  it('mantiene estable la referencia de setAsientos entre renders', () => {
    const { result } = renderHook(() => useConfiguracionVehiculoPublicacion());
    const actualizarAsientos = result.current.setAsientos;

    act(() => result.current.setAsientos('6'));

    expect(result.current.setAsientos).toBe(actualizarAsientos);
  });

  it('conserva solo los asientos válidos al cambiar el tipo de vehículo', () => {
    const { result } = renderHook(() => useConfiguracionVehiculoPublicacion());

    act(() => result.current.setAsientosNoDisponibles(['rear_left', 'rear_middle', 'rear_right']));
    act(() => result.current.setTipoVehiculo('colectivo'));

    expect(result.current.tipoVehiculo).toBe('colectivo');
    expect(result.current.asientosNoDisponibles).toEqual(['rear_left', 'rear_right']);
  });

  it('evita duplicar métodos de pago al alternarlos repetidamente', () => {
    const { result } = renderHook(() => useConfiguracionVehiculoPublicacion());

    act(() => {
      result.current.alternarMetodoPago('transferencia');
      result.current.alternarMetodoPago('transferencia');
      result.current.alternarMetodoPago('mercadopago');
    });

    expect(result.current.metodosPagoSeleccionados).toEqual(['efectivo', 'mercadopago']);
  });
});
