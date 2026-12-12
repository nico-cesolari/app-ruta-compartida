// Archivo: mobile/__tests__/SelectorVistaResultadosInicio.component.test.tsx
import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SelectorVistaResultadosInicio } from '../src/presentation/components/inicio/SelectorVistaResultadosInicio';

jest.mock('../src/presentation/components/Icono', () => ({ Icono: () => null }));

describe('SelectorVistaResultadosInicio', () => {
  it('permite alternar Lista y Mapa con las pestañas alineadas a la derecha', () => {
    const onCambiar = jest.fn();
    const { rerender } = render(
      <SelectorVistaResultadosInicio vista="lista" onCambiar={onCambiar} />,
    );

    const lista = screen.getByRole('tab', { name: 'Ver resultados en lista' });
    const mapa = screen.getByRole('tab', { name: 'Ver resultados en mapa' });
    const estilo = StyleSheet.flatten(screen.getByLabelText('Vista de resultados').props.style);

    expect(estilo.justifyContent).toBe('flex-end');
    expect(lista.props.accessibilityState?.selected).toBe(true);
    expect(mapa.props.accessibilityState?.selected).toBe(false);

    fireEvent.press(mapa);
    expect(onCambiar).toHaveBeenCalledWith('mapa');

    rerender(<SelectorVistaResultadosInicio vista="mapa" onCambiar={onCambiar} />);
    expect(screen.getByRole('tab', { name: 'Ver resultados en mapa' }).props.accessibilityState?.selected).toBe(true);
  });
});
