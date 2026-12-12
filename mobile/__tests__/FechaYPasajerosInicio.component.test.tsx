// Archivo: mobile/__tests__/FechaYPasajerosInicio.component.test.tsx
import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FechaYPasajerosInicio } from '../src/presentation/components/inicio/FechaYPasajerosInicio';

jest.mock('../src/presentation/context/IdiomaContext', () => ({
  useIdioma: () => ({
    t: (clave: string) => ({
      'home.passengerCount': 'Cantidad de pasajeros: {count}',
      'home.passengers': 'Pasajeros',
      'home.oneLessPassenger': 'Un pasajero menos',
      'home.oneMorePassenger': 'Un pasajero más',
      'home.departureDate': 'Fecha de salida',
      'home.chooseDate': 'Elegir fecha',
    }[clave] ?? clave),
  }),
}));
jest.mock('../src/presentation/components/CalendarPicker', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const Native = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    CalendarPicker: ({ fecha, placeholder, completada }: { fecha?: string; placeholder: string; completada?: boolean }) => ReactActual.createElement(
      Native.Text,
      { testID: 'calendar-picker', accessibilityLabel: completada ? 'fecha-completada' : 'fecha-pendiente' },
      fecha || placeholder,
    ),
  };
});
jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
}));

const crearProps = (pasajeros: string, onChangePasajeros = jest.fn()) => ({
  fecha: '2026-12-05',
  fechaManual: false,
  desde: '',
  hasta: '',
  calendarResetKey: 0,
  solicitudAbrirCalendario: 0,
  onChangeFecha: jest.fn(),
  pasajeros,
  onChangePasajeros,
});

describe('FechaYPasajerosInicio', () => {
  it('limita el stepper al rango de uno a cuatro pasajeros', () => {
    const onChangePasajeros = jest.fn();
    render(<FechaYPasajerosInicio {...crearProps('3', onChangePasajeros)} />);
    const etiquetaFecha = StyleSheet.flatten(screen.getByText('Fecha de salida').props.style);
    expect(etiquetaFecha.fontSize).toBe(13);
    expect(etiquetaFecha.fontWeight).toBe('700');

    fireEvent.press(screen.getByRole('button', { name: 'Un pasajero más' }));
    expect(onChangePasajeros).toHaveBeenCalledWith('4');
  });

  it('anuncia el número de pasajeros y localiza el selector de fecha', () => {
    render(<FechaYPasajerosInicio {...crearProps('2')} />);

    expect(screen.getByText('Fecha de salida')).toBeTruthy();
    expect(screen.getByText('Elegir fecha')).toBeTruthy();
    expect(screen.getByText('2').props.accessibilityLabel).toBe('Cantidad de pasajeros: 2');
    expect(screen.getByText('2').props.accessibilityLiveRegion).toBe('polite');
  });

  it('no presenta como elegida la fecha inicial si todavía no se confirmó', () => {
    render(<FechaYPasajerosInicio {...crearProps('1')} />);

    expect(screen.getByTestId('calendar-picker').props.children).toBe('Elegir fecha');
    expect(screen.getByTestId('calendar-picker').props.accessibilityLabel).toBe('fecha-pendiente');
  });

  it('muestra la fecha cuando fue seleccionada explícitamente', () => {
    render(<FechaYPasajerosInicio {...crearProps('1')} fechaManual />);

    expect(screen.getByTestId('calendar-picker').props.children).toBe('2026-12-05');
    expect(screen.getByTestId('calendar-picker').props.accessibilityLabel).toBe('fecha-completada');
  });

  it('deshabilita el incremento al llegar a cuatro pasajeros', () => {
    const onChangePasajeros = jest.fn();
    render(<FechaYPasajerosInicio {...crearProps('4', onChangePasajeros)} />);

    const incrementar = screen.getByRole('button', { name: 'Un pasajero más' });
    expect(incrementar.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(incrementar);
    expect(onChangePasajeros).not.toHaveBeenCalled();
  });

  it('normaliza un valor heredado superior a cuatro antes de mostrarlo', () => {
    render(<FechaYPasajerosInicio {...crearProps('8')} />);
    expect(screen.getByText('4')).toBeTruthy();
  });
});
