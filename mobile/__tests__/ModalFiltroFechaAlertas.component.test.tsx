// Archivo: mobile/__tests__/ModalFiltroFechaAlertas.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ModalFiltroFechaAlertas } from '../src/presentation/components/alertas/ModalFiltroFechaAlertas';

jest.mock('@react-native-community/datetimepicker', () => {
  const ReactMock = require('react');
  const { Pressable, Text } = require('react-native');
  return function DateTimePickerMock({ value, onChange }: { value: Date; onChange: (event: null, date: Date) => void }) {
    return ReactMock.createElement(
      Pressable,
      {
        accessibilityRole: 'button',
        accessibilityLabel: 'Elegir fecha de prueba',
        onPress: () => onChange(null, new Date('2026-12-29T12:00:00.000Z')),
      },
      ReactMock.createElement(Text, null, value.toISOString()),
    );
  };
});

jest.mock('../src/presentation/components/HojaInferior', () => ({
  HojaInferior: ({ children, visible }: { children: React.ReactNode; visible: boolean }) =>
    visible ? children : null,
}));

describe('ModalFiltroFechaAlertas', () => {
  const fecha = new Date('2026-12-28T12:00:00.000Z');

  it('mantiene cerrado el modal cuando no hay un filtro seleccionado', () => {
    render(
      <ModalFiltroFechaAlertas
        campo={null}
        fecha={fecha}
        onCambiarFecha={jest.fn()}
        onCerrar={jest.fn()}
        onConfirmar={jest.fn()}
      />,
    );

    expect(screen.queryByText('Salidas desde')).toBeNull();
    expect(screen.queryByText('Salidas hasta')).toBeNull();
  });

  it('presenta el límite correcto y comunica el cambio de fecha', () => {
    const onCambiarFecha = jest.fn();
    const fechaMinima = new Date('2026-12-28T00:00:00.000Z');
    render(
      <ModalFiltroFechaAlertas
        campo="hasta"
        fecha={fecha}
        fechaMinima={fechaMinima}
        onCambiarFecha={onCambiarFecha}
        onCerrar={jest.fn()}
        onConfirmar={jest.fn()}
      />,
    );

    expect(screen.getByText('Salidas hasta')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Elegir fecha de prueba'));
    expect(onCambiarFecha).toHaveBeenCalledWith(new Date('2026-12-29T12:00:00.000Z'));
  });

  it('mantiene separadas las acciones cancelar y aplicar', () => {
    const onCerrar = jest.fn();
    const onConfirmar = jest.fn();
    render(
      <ModalFiltroFechaAlertas
        campo="desde"
        fecha={fecha}
        onCambiarFecha={jest.fn()}
        onCerrar={onCerrar}
        onConfirmar={onConfirmar}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCerrar).toHaveBeenCalledTimes(1);
    expect(onConfirmar).not.toHaveBeenCalled();

    fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
  });
});
