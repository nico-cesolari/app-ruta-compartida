// Archivo: mobile/__tests__/PasoRutaPublicacion.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PasoRutaPublicacion } from '../src/presentation/components/publicacion/PasoRutaPublicacion';

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

jest.mock('../src/presentation/components/publicacion/SelectorUbicacionPublicacion', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const Native = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    SelectorUbicacionPublicacion: ({ visible, titulo }: { visible: boolean; titulo: string }) => (
      visible ? ReactActual.createElement(Native.Text, { testID: 'selector-mapa' }, titulo) : null
    ),
  };
});

const crearProps = (extremo: 'origen' | 'destino') => ({
  extremo,
  localidad: null,
  direccion: '',
  evento: null,
  onSeleccionarLocalidad: jest.fn(),
  onAbrirEventos: jest.fn(),
  buscarUbicaciones: jest.fn(async () => []),
  obtenerDetalleUbicacion: jest.fn(),
  obtenerUbicacionPorCoordenadas: jest.fn(),
});

describe('PasoRutaPublicacion', () => {
  it('muestra únicamente el punto de partida y permite elegir un evento', () => {
    const props = crearProps('origen');
    render(<PasoRutaPublicacion {...props} />);

    expect(screen.getByText('Punto de partida')).toBeTruthy();
    expect(screen.queryByText('Destino')).toBeNull();
    expect(screen.queryByText('Intercambiar')).toBeNull();

    fireEvent.press(screen.getByText('Elegir un evento'));
    expect(props.onAbrirEventos).toHaveBeenCalledTimes(1);
  });

  it('muestra únicamente el destino y abre su selector de mapa', () => {
    const props = crearProps('destino');
    render(<PasoRutaPublicacion {...props} />);

    expect(screen.getByText('Destino')).toBeTruthy();
    expect(screen.queryByText('Punto de partida')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Elegir destino' }));
    expect(screen.getByTestId('selector-mapa').props.children).toBe('Elegí el destino');
  });
});
