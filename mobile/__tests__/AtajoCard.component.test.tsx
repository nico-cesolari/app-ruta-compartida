// Archivo: mobile/__tests__/AtajoCard.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { AtajoCard } from '../src/presentation/components/atajos/AtajoCard';

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

describe('AtajoCard', () => {
  it('organiza el acceso en horizontal y aprovecha el ancho disponible', () => {
    render(
      <AtajoCard
        etiqueta="Métodos de pago"
        icono="credit-card"
        ancho={164}
        onPress={jest.fn()}
      />,
    );

    const boton = screen.getByRole('button', { name: 'Métodos de pago, botón' });
    const estiloPresionable = boton.props.style;
    const estilosTarjeta = StyleSheet.flatten(
      typeof estiloPresionable === 'function'
        ? estiloPresionable({ pressed: false })
        : estiloPresionable,
    );
    const etiqueta = screen.getByText('Métodos de pago');
    const estilosEtiqueta = StyleSheet.flatten(etiqueta.props.style);

    expect(estilosTarjeta.flexDirection).toBe('row');
    expect(estilosTarjeta.justifyContent).toBe('flex-start');
    expect(estilosTarjeta.alignItems).toBe('center');
    expect(estilosTarjeta.width).toBe(164);
    expect(estilosEtiqueta.textAlign).toBe('left');
    expect(etiqueta.props.numberOfLines).toBe(2);
  });

  it('mantiene la acción accesible y ejecuta el acceso seleccionado', () => {
    const onPress = jest.fn();
    render(
      <AtajoCard
        etiqueta="Mis viajes"
        icono="car-front"
        ancho={160}
        onPress={onPress}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Mis viajes, botón' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
