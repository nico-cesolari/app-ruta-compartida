// Archivo: mobile/__tests__/CalendarPicker.component.test.tsx
import React from 'react';
import { fireEvent, render as renderBase, screen } from '@testing-library/react-native';
import { CalendarPicker, type SeleccionFechas } from '../src/presentation/components/CalendarPicker';

jest.mock('../src/presentation/components/HojaInferior', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const Native = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    HojaInferior: ({ children }: { children: React.ReactNode }) =>
      ReactActual.createElement(Native.View, null, children),
  };
});
import { IdiomaProvider } from '../src/presentation/context/IdiomaContext';

const render = (ui: React.ReactElement) => renderBase(ui, { wrapper: IdiomaProvider });

describe('CalendarPicker (componente)', () => {
  it('abre desde la acción de generar alerta y permite elegir una fecha de salida', async () => {
    const onChange = jest.fn<void, [SeleccionFechas]>();
    render(
      <CalendarPicker
        permitirRango={false}
        minDate="2030-01-01"
        abrirEnSolicitud={1}
        onChange={onChange}
      />,
    );

    fireEvent.press(await screen.findByText('15', { exact: true }));
    fireEvent.press(screen.getByRole('button', { name: 'Aplicar fecha seleccionada' }));

    expect(onChange).toHaveBeenCalledWith({
      modo: 'dia',
      fecha: '2030-01-15',
      desde: '',
      hasta: '',
    });
  });

  it('permite seleccionar varios días individuales sin convertirlos en un rango', () => {
    const onChange = jest.fn<void, [SeleccionFechas]>();
    render(
      <CalendarPicker
        seleccionMultiple
        permitirRango={false}
        minDate="2030-01-01"
        onChange={onChange}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Elegir fecha o rango' }));
    fireEvent.press(screen.getByText('10', { exact: true }));
    fireEvent.press(screen.getByText('18', { exact: true }));
    fireEvent.press(screen.getByRole('button', { name: 'Aplicar fecha seleccionada' }));

    expect(onChange).toHaveBeenCalledWith({
      modo: 'dia',
      fecha: '2030-01-10',
      fechas: ['2030-01-10', '2030-01-18'],
      desde: '',
      hasta: '',
    });
  });

  it('confirma un rango de fechas con inicio y fin válidos', () => {
    // Arrange
    const onChange = jest.fn<void, [SeleccionFechas]>();
    render(
      <CalendarPicker
        minDate="2026-11-01"
        onChange={onChange}
      />,
    );

    // Act
    fireEvent.press(screen.getByRole('button', { name: 'Elegir fecha o rango' }));
    fireEvent.press(screen.getByRole('radio', { name: 'Seleccionar un rango de fechas' }));
    fireEvent.press(screen.getByRole('button', { name: '2026-11-12' }));
    fireEvent.press(screen.getByRole('button', { name: '2026-11-15' }));
    fireEvent.press(screen.getByRole('button', { name: 'Aplicar fecha seleccionada' }));

    // Assert
    expect(onChange).toHaveBeenCalledWith({
      modo: 'rango',
      fecha: '',
      desde: '2026-11-12',
      hasta: '2026-11-15',
    });
  });
});
