// Archivo: mobile/__tests__/useNavegacionSolicitudReserva.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useState } from 'react';
import { useNavegacionSolicitudReserva } from '../src/presentation/hooks/useNavegacionSolicitudReserva';
import type { Ride } from '../src/modules/viajes';

const viajeConAcompanantes = { id: 'viaje-1', aceptaMascotas: true, aceptaBebes: true } as Ride;
const viajeSimple = { id: 'viaje-2', aceptaMascotas: false, aceptaBebes: false } as Ride;

function preparar(overrides: Partial<Parameters<typeof useNavegacionSolicitudReserva>[0]> = {}) {
  const dispatch = jest.fn();
  const hook = renderHook(() => {
    const [paso, setPaso] = useState(overrides.paso ?? 1);
    return {
      ...useNavegacionSolicitudReserva({
        viaje: viajeSimple, cantidadSeleccionada: 1,
        asientosDisponibles: 2, asientosSeleccionados: ['A1'],
        viajaConMascota: false, detalleMascotas: '', viajaConBebe: false,
        confirmoCondicionesBebe: false, motivoViaje: null, detalleMotivoViaje: '',
        pasajerosListos: true,
        ...overrides, paso, setPaso, dispatch,
      }),
      paso,
    };
  });
  return { ...hook, dispatch };
}

describe('useNavegacionSolicitudReserva', () => {
  it('salta acompañantes cuando el viaje no admite mascotas ni bebés', () => {
    const { result } = preparar();

    act(() => result.current.continuar());

    expect(result.current.paso).toBe(3);
  });

  it('requiere motivo del viaje antes de avanzar al resumen', () => {
    const { result, dispatch } = preparar({ paso: 3 });

    act(() => result.current.continuar());

    expect(result.current.paso).toBe(3);
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      tipo: 'error-validacion',
      mensaje: expect.stringContaining('motivo de tu viaje'),
    }));
  });

  it('avanza al resumen cuando el motivo y los pasajeros están completos', () => {
    const { result } = preparar({
      paso: 3,
      motivoViaje: 'trabajo',
      pasajerosListos: true,
    });

    act(() => result.current.continuar());

    expect(result.current.paso).toBe(4);
  });

  it('desde el resumen vuelve al paso de motivo y pasajeros', () => {
    const { result } = preparar({
      viaje: viajeConAcompanantes,
      paso: 4,
      motivoViaje: 'trabajo',
    });

    act(() => result.current.volver());

    expect(result.current.paso).toBe(3);
  });

  it('incluye el paso de acompañantes cuando el viaje lo admite', () => {
    const { result } = preparar({ viaje: viajeConAcompanantes });

    act(() => result.current.continuar());

    expect(result.current.paso).toBe(2);
  });

  it('valida la descripción de la mascota antes de avanzar', () => {
    const { result, dispatch } = preparar({
      paso: 2, viaje: viajeConAcompanantes, viajaConMascota: true, detalleMascotas: '  ',
    });

    act(() => result.current.continuar());

    expect(result.current.paso).toBe(2);
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      tipo: 'error-validacion',
      mensaje: expect.stringContaining('mascota'),
    }));
  });

  it('valida la confirmación de condiciones para bebés', () => {
    const { result, dispatch } = preparar({
      paso: 2, viaje: viajeConAcompanantes, viajaConBebe: true, confirmoCondicionesBebe: false,
    });

    act(() => result.current.continuar());

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      tipo: 'error-validacion',
      mensaje: expect.stringContaining('retención infantil'),
    }));
  });

  it('impide avanzar al resumen si faltan datos de pasajeros', () => {
    const { result, dispatch } = preparar({ paso: 3, pasajerosListos: false });

    act(() => result.current.continuar());

    expect(result.current.paso).toBe(1);
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'error-validacion' }));
  });

  it('vuelve desde pasajeros al paso correcto según las condiciones del viaje', () => {
    const { result } = preparar({ viaje: viajeSimple, paso: 3 });
    act(() => result.current.volver());
    expect(result.current.paso).toBe(1);
  });
});
