// Archivo: mobile/__tests__/SelectorModoGestionAsientos.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SelectorModoGestionAsientos } from '../src/presentation/components/asientos/SelectorModoGestionAsientos';

describe('SelectorModoGestionAsientos', () => {
  it('explica el efecto de la opción seleccionada y permite cambiar de modo', () => {
    const onCambiar = jest.fn();
    render(
      <SelectorModoGestionAsientos
        valor="no-disponible"
        onCambiar={onCambiar}
      />,
    );

    const grupo = screen.getByRole('radiogroup', { name: 'Tipo de gestión de asientos' });
    const noDisponible = screen.getByRole('radio', { name: 'Marcar como no disponible' });
    const acompanantes = screen.getByRole('radio', { name: 'Marcar como acompañantes' });

    expect(grupo).toBeTruthy();
    expect(noDisponible.props.accessibilityState.selected).toBe(true);
    expect(acompanantes.props.accessibilityState.selected).toBe(false);
    expect(screen.getByText('Estas plazas no se ofrecerán a los pasajeros.')).toBeTruthy();

    fireEvent.press(acompanantes);
    expect(onCambiar).toHaveBeenCalledWith('ocupado');
  });

  it('deshabilita ambas opciones durante el guardado y anuncia el motivo', () => {
    const onCambiar = jest.fn();
    render(
      <SelectorModoGestionAsientos
        valor="ocupado"
        deshabilitado
        onCambiar={onCambiar}
      />,
    );

    const noDisponible = screen.getByRole('radio', { name: 'Marcar como no disponible' });
    const acompanantes = screen.getByRole('radio', { name: 'Marcar como acompañantes' });

    expect(noDisponible.props.accessibilityState).toMatchObject({ disabled: true, selected: false });
    expect(acompanantes.props.accessibilityState).toMatchObject({ disabled: true, selected: true });
    expect(screen.getByText('Estas plazas quedan ocupadas por tus acompañantes y no se pueden reservar.')).toBeTruthy();

    fireEvent.press(noDisponible);
    expect(onCambiar).not.toHaveBeenCalled();
  });
});
