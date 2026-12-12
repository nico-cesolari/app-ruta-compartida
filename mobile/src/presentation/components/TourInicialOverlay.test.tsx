// Archivo: mobile/src/presentation/components/TourInicialOverlay.test.tsx
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TourInicialOverlay } from './TourInicialOverlay';

const paso = {
  pestana: 'home' as const,
  titulo: 'Encontrá tu próximo viaje',
  descripcion: 'Elegí origen, destino y fecha para explorar recorridos disponibles.',
};

describe('TourInicialOverlay', () => {
  it('presenta el paso actual y permite avanzar', () => {
    const onSiguiente = jest.fn();
    const { getByText, getByRole } = render(
      <TourInicialOverlay
        paso={paso}
        indice={0}
        total={4}
        rectangulo={{ x: 120, y: 720, width: 80, height: 70 }}
        onOmitir={jest.fn()}
        onVolver={jest.fn()}
        onSiguiente={onSiguiente}
      />,
    );

    expect(getByText('Encontrá tu próximo viaje')).toBeTruthy();
    expect(getByText('1 / 4')).toBeTruthy();
    fireEvent.press(getByRole('button', { name: 'Siguiente paso' }));
    expect(onSiguiente).toHaveBeenCalledTimes(1);
  });

  it('permite omitir el recorrido y finalizar en el último paso', () => {
    const onOmitir = jest.fn();
    const onSiguiente = jest.fn();
    const { getByRole, getByText } = render(
      <TourInicialOverlay
        paso={{ ...paso, titulo: 'Configurá tu cuenta' }}
        indice={3}
        total={4}
        rectangulo={null}
        onOmitir={onOmitir}
        onVolver={jest.fn()}
        onSiguiente={onSiguiente}
      />,
    );

    fireEvent.press(getByRole('button', { name: 'Omitir recorrido' }));
    fireEvent.press(getByRole('button', { name: 'Finalizar recorrido' }));
    expect(onOmitir).toHaveBeenCalledTimes(1);
    expect(onSiguiente).toHaveBeenCalledTimes(1);
    expect(getByText('Finalizar')).toBeTruthy();
  });
});
