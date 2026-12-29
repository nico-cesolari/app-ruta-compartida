// Archivo: mobile/__tests__/SelectorAsientosPublicacion.component.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { SelectorAsientosPublicacion } from '../src/presentation/components/publicacion/SelectorAsientosPublicacion';

jest.mock('../src/presentation/components/SelectorAsientos', () => ({
  detectarTipoVehiculo: (modelo: string) => /camion/i.test(modelo) ? 'camion' : 'auto',
  crearLayoutAsientosPorVehiculo: (cantidad = 3) => [
    { id: 'driver', etiqueta: 'Conductor', rol: 'conductor', x: 10, y: 10, width: 20, height: 20 },
    ...['seat-a', 'seat-b', 'seat-c'].slice(0, cantidad).map((id, index) => ({
      id, etiqueta: `Asiento ${index + 1}`, rol: 'pasajero', x: 35 + index * 22, y: 10, width: 18, height: 20,
    })),
  ],
  SelectorAsientos: () => null,
}));

jest.mock('../src/presentation/components/publicacion/CampoNumeroPublicacion', () => ({
  CampoNumeroPublicacion: () => null,
}));

jest.mock('../src/presentation/components/BotonAccion', () => ({
  BotonAccion: () => null,
}));

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

const propsBase = {
  asientos: '3',
  tipoVehiculo: 'auto' as const,
  noDisponibles: [] as string[],
  ocupadosConductor: [] as string[],
  onCambiarOcupadosConductor: jest.fn(),
  onCambiarAsientos: jest.fn(),
  onCambiarNoDisponibles: jest.fn(),
};

describe('SelectorAsientosPublicacion', () => {
  it('no cuenta dos veces una plaza bloqueada y anuncia el total disponible', () => {
    render(
      <SelectorAsientosPublicacion
        {...propsBase}
        noDisponibles={['seat-a', 'seat-a', 'seat-b']}
      />,
    );

    expect(
      screen.getByLabelText('1 plaza disponible para reservar de 3 ofrecidas'),
    ).toBeTruthy();
    expect(screen.getByText('1 plaza disponible')).toBeTruthy();
    expect(screen.getByText('de 3 ofrecidas')).toBeTruthy();
  });

  it('limita una cabina de camión a dos plazas para acompañantes', () => {
    render(
      <SelectorAsientosPublicacion
        {...propsBase}
        asientos="5"
        vehiculoModelo="Camión Iveco"
      />,
    );

    expect(propsBase.onCambiarAsientos).toHaveBeenCalledWith('2');
    expect(screen.getByText('En esta cabina se permiten hasta dos plazas para acompañantes, además del conductor.')).toBeTruthy();
    expect(screen.getByText('2 plazas disponibles')).toBeTruthy();
    expect(screen.getByText('de 2 ofrecidas')).toBeTruthy();
  });

  it('mantiene todas las plazas disponibles cuando no hay bloqueos', () => {
    render(<SelectorAsientosPublicacion {...propsBase} />);

    expect(
      screen.getByLabelText('3 plazas disponibles para reservar de 3 ofrecidas'),
    ).toBeTruthy();
  });
});
