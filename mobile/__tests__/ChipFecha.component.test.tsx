// Archivo: mobile/__tests__/ChipFecha.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { ChipFecha } from '../src/presentation/components/ChipFecha';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
}));

describe('ChipFecha', () => {
  beforeEach(() => {
    jest.mocked(Haptics.selectionAsync).mockClear();
  });
  it('mantiene la selección aunque la vibración no esté disponible', async () => {
    const onPress = jest.fn();
    jest.mocked(Haptics.selectionAsync).mockRejectedValueOnce(new Error('Haptics no disponible'));

    render(
      <ChipFecha
        etiqueta="Mañana"
        seleccionado={false}
        onPress={onPress}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Mañana' }));
    await Promise.resolve();

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('no repite la acción ni activa vibración para la fecha ya seleccionada', () => {
    const onPress = jest.fn();

    render(
      <ChipFecha
        etiqueta="Hoy"
        seleccionado
        onPress={onPress}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Hoy' }));

    expect(onPress).not.toHaveBeenCalled();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });
});
