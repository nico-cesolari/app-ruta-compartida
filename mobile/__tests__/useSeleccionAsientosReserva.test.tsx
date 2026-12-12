// Archivo: mobile/__tests__/useSeleccionAsientosReserva.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useState } from 'react';
import { useSeleccionAsientosReserva } from '../src/presentation/hooks/useSeleccionAsientosReserva';
import type { PasajeroReservaBorrador } from '../src/modules/reservas';
import type { User } from '../src/modules/identidad';

const borrador = (clave: string) => ({ clave, nombre: '', apellido: '' } as PasajeroReservaBorrador);
const usuario = { googleId: 'usuario-1', nombre: 'Ana' } as User;

function preparar(pasajerosIniciales: PasajeroReservaBorrador[] = []) {
  const dispatch = jest.fn();
  const seleccionarYo = jest.fn();
  const crearBorradorPasajero = jest.fn((indice: number) => borrador(`nuevo-${indice}`));
  const hook = renderHook(() => {
    const [pasajeros, setPasajeros] = useState(pasajerosIniciales);
    return {
      ...useSeleccionAsientosReserva({
        pasajeros, setPasajeros, dispatch, usuario,
        crearBorradorPasajero, seleccionarYo,
      }),
      pasajeros,
    };
  });
  return { ...hook, dispatch, seleccionarYo, crearBorradorPasajero };
}

describe('useSeleccionAsientosReserva', () => {
  it('crea un borrador por asiento y precarga al titular en la primera selección', () => {
    const { result, dispatch, seleccionarYo, crearBorradorPasajero } = preparar();

    act(() => result.current.alCambiarAsientos(['A1', 'A2']));

    expect(dispatch).toHaveBeenCalledWith({ tipo: 'seleccionar-asientos', asientos: ['A1', 'A2'] });
    expect(result.current.pasajeros.map(p => p.clave)).toEqual(['nuevo-0', 'nuevo-1']);
    expect(crearBorradorPasajero).toHaveBeenCalledTimes(2);
    expect(seleccionarYo).toHaveBeenCalledWith(0);
  });

  it('conserva borradores existentes al reducir y volver a ampliar asientos', () => {
    const { result, crearBorradorPasajero } = preparar([borrador('existente-1'), borrador('existente-2')]);

    act(() => result.current.alCambiarAsientos(['A1']));
    expect(result.current.pasajeros.map(p => p.clave)).toEqual(['existente-1']);
    expect(crearBorradorPasajero).not.toHaveBeenCalled();
  });
});
