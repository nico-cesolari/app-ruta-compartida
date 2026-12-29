// Archivo: mobile/__tests__/SelectorVehiculoRegistradoPublicacion.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SelectorVehiculoRegistradoPublicacion } from '../src/presentation/components/publicacion/SelectorVehiculoRegistradoPublicacion';
import type { VehiculoConductorDto } from '../src/data/datasources/ViajesApi';

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

jest.mock('../src/presentation/components/IconoVehiculo', () => ({
  IconoVehiculo: () => null,
}));

const vehiculoBase: VehiculoConductorDto = {
  id: 'vehiculo-1',
  marca_modelo: 'Toyota Corolla',
  marca: 'Toyota',
  modelo: 'Corolla',
  version: null,
  tipo_vehiculo: 'auto',
  asientos_pasajeros: 4,
  anio: 2022,
  patente: 'AB123CD',
  color: 'Gris',
  foto_vehiculo: null,
  estado: 'activo',
  estado_patente: 'verificada',
  es_principal: true,
  creado: '2026-01-01T12:00:00-03:00',
  actualizado: '2026-01-01T12:00:00-03:00',
  revision: 1,
};

describe('SelectorVehiculoRegistradoPublicacion', () => {
  it('presenta el botón para entrar a Mis vehículos si todavía no se eligió uno', () => {
    const abrir = jest.fn();
    render(
      <SelectorVehiculoRegistradoPublicacion
        seleccionado={null}
        onAbrirSelector={abrir}
      />,
    );

    expect(screen.getByText('Elegí el vehículo con el que viajás')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Seleccionar vehículo' }));
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it('resume el vehículo elegido y permite cambiarlo', () => {
    const abrir = jest.fn();
    render(
      <SelectorVehiculoRegistradoPublicacion
        seleccionado={vehiculoBase}
        onAbrirSelector={abrir}
      />,
    );

    expect(screen.getByText('Toyota Corolla')).toBeTruthy();
    expect(screen.getByText('AB123CD · 4 asientos')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Cambiar vehículo' }));
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it('bloquea la apertura mientras se está publicando', () => {
    const abrir = jest.fn();
    render(
      <SelectorVehiculoRegistradoPublicacion
        seleccionado={vehiculoBase}
        onAbrirSelector={abrir}
        deshabilitado
      />,
    );

    const button = screen.getByRole('button', { name: 'Cambiar vehículo' });
    expect(button.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(button);
    expect(abrir).not.toHaveBeenCalled();
  });
});
