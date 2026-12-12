// Archivo: mobile/__tests__/OrdenamientoResultadosInicio.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { OrdenamientoResultadosInicio } from '../src/presentation/components/inicio/OrdenamientoResultadosInicio';

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Icon = () => React.createElement(View);
  return {
    ArrowDown: Icon,
    ArrowUp: Icon,
    ChevronDown: Icon,
    ChevronUp: Icon,
    ThumbsUp: Icon,
    Award: Icon,
    Star: Icon,
  };
});

describe('OrdenamientoResultadosInicio', () => {
  it('mantiene el control compacto y despliega los cuatro criterios en horizontal', () => {
    render(
      <OrdenamientoResultadosInicio
        criterio="recomendado"
        direcciones={{ salida: 'asc', precio: 'asc', valoracion: 'desc' }}
        onCambiar={jest.fn()}
      />,
    );

    expect(screen.getByText('Ordenar por')).toBeTruthy();
    expect(screen.getByText('Recomendados')).toBeTruthy();
    expect(screen.UNSAFE_getAllByType(require('react-native').ScrollView)).toHaveLength(0);

    fireEvent.press(screen.getByRole('button', { name: 'Cambiar orden de los viajes' }));

    expect(screen.UNSAFE_getAllByType(require('react-native').ScrollView)).toHaveLength(0);
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(screen.getByRole('radio', { name: /Ordenar por Recomendados/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Ordenar por Salida/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Ordenar por Precio/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Ordenar por Valoración/ })).toBeTruthy();
  });

  it('permite cambiar e invertir el orden sin cerrar las opciones', () => {
    const onCambiar = jest.fn();
    const { rerender } = render(
      <OrdenamientoResultadosInicio
        criterio="precio"
        direcciones={{ salida: 'asc', precio: 'desc', valoracion: 'asc' }}
        onCambiar={onCambiar}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Cambiar orden de los viajes' }));
    expect(screen.getByRole('radio', { name: /Ordenar por Precio, descendente, seleccionado/ })).toBeTruthy();

    fireEvent.press(screen.getByRole('radio', { name: /Ordenar por Salida/ }));
    expect(onCambiar).toHaveBeenCalledWith('salida');
    expect(screen.getAllByRole('radio')).toHaveLength(4);

    rerender(
      <OrdenamientoResultadosInicio
        criterio="salida"
        direcciones={{ salida: 'asc', precio: 'desc', valoracion: 'asc' }}
        onCambiar={onCambiar}
      />,
    );
    fireEvent.press(screen.getByRole('radio', { name: /Ordenar por Salida, ascendente, seleccionado/ }));
    expect(onCambiar).toHaveBeenLastCalledWith('salida');
    expect(screen.getAllByRole('radio')).toHaveLength(4);

    fireEvent.press(screen.getByRole('button', { name: 'Ocultar opciones para ordenar' }));
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });
});
