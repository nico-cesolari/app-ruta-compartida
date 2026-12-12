// Archivo: mobile/__tests__/useEstadoReservaInicio.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import type { Ride } from '../src/modules/viajes';
import { useEstadoReservaInicio } from '../src/presentation/hooks/useEstadoReservaInicio';

jest.mock('../src/presentation/hooks/useMetodoPagoPreferido', () => ({
  useMetodoPagoPreferido: () => ({
    metodoPagoPreferido: 'efectivo',
    setMetodoPagoPreferido: jest.fn(),
  }),
}));

const viaje = {
  id: 'viaje-1',
  asientosLibres: 3,
  layoutAsientos: [
    { id: 'driver', etiqueta: 'Conductor', rol: 'conductor', x: 0, y: 0, width: 10, height: 10 },
    { id: 'a', etiqueta: 'Asiento A', rol: 'pasajero', x: 0, y: 0, width: 10, height: 10 },
    { id: 'b', etiqueta: 'Asiento B', rol: 'pasajero', x: 0, y: 0, width: 10, height: 10 },
    { id: 'c', etiqueta: 'Asiento C', rol: 'pasajero', x: 0, y: 0, width: 10, height: 10 },
  ],
  asientosBloqueados: ['a'],
  metodosPago: ['efectivo', 'transferencia'],
} as unknown as Ride;

describe('useEstadoReservaInicio', () => {
  it('calcula los asientos realmente disponibles usando el mapa y el viaje', () => {
    const { result } = renderHook(() => useEstadoReservaInicio({ usuario: null }));

    expect(result.current.viajeReserva).toBeNull();
    expect(result.current.asientosDisponiblesReserva).toBe(0);

    act(() => {
      result.current.dispatchReserva({ tipo: 'abrir', viaje });
    });

    expect(result.current.viajeReserva?.id).toBe('viaje-1');
    expect(result.current.asientosDisponiblesReserva).toBe(2);
    expect(result.current.metodosPagoDisponiblesReserva).toEqual([
      'efectivo',
      'transferencia',
    ]);
    expect(result.current.mensajeEstadoReserva).toBe('Elegí al menos un asiento para continuar.');
  });

  it('genera el mismo plano que el editor usando capacidad y tipo de vehículo cuando la API no envía layout', () => {
    const viajeSinPlano = {
      ...viaje,
      layoutAsientos: undefined,
      asientosTotales: 8,
      vehiculoMarcaModelo: null,
      tipoVehiculo: 'colectivo',
      asientosLibres: 8,
      asientosBloqueados: [],
    } as unknown as Ride;
    const { result } = renderHook(() => useEstadoReservaInicio({ usuario: null }));

    act(() => {
      result.current.dispatchReserva({ tipo: 'abrir', viaje: viajeSinPlano });
    });

    expect(result.current.layoutAsientosReserva.filter(asiento => asiento.rol === 'pasajero')).toHaveLength(8);
    expect(result.current.layoutAsientosReserva).toHaveLength(9);
    expect(result.current.asientosDisponiblesReserva).toBe(8);
    expect(result.current.layoutAsientosReserva[2].x).toBe(2.25);
  });

  it('mantiene la validación de pasajeros separada de la selección de asientos', () => {
    const { result } = renderHook(() => useEstadoReservaInicio({ usuario: null }));

    act(() => {
      result.current.dispatchReserva({ tipo: 'abrir', viaje });
      result.current.dispatchReserva({
        tipo: 'seleccionar-asientos',
        asientos: ['b'],
      });
    });

    expect(result.current.cantidadSeleccionadaReserva).toBe(1);
    expect(result.current.pasajerosListosParaEnviar).toBe(false);
    expect(result.current.mensajeEstadoReserva)
      .toBe('Completá los datos y el método de pago de cada pasajero.');
  });

  it('limpia el error visual cuando cambia la selección de asientos', () => {
    const { result } = renderHook(() => useEstadoReservaInicio({ usuario: null }));

    act(() => {
      result.current.dispatchReserva({ tipo: 'abrir', viaje });
      result.current.dispatchReserva({
        tipo: 'seleccionar-asientos',
        asientos: ['b'],
      });
      result.current.dispatchReserva({
        tipo: 'error-validacion',
        mensaje: 'Elegí un pasajero válido.',
      });
    });

    expect(result.current.errorSeleccionAsientos).toBe('Elegí un pasajero válido.');

    act(() => {
      result.current.dispatchReserva({
        tipo: 'seleccionar-asientos',
        asientos: ['c'],
      });
    });

    expect(result.current.errorSeleccionAsientos).toBeNull();
    expect(result.current.asientosSeleccionados).toEqual(['c']);
  });
});
