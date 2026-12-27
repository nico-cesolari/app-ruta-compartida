// Archivo: mobile/__tests__/SelectorVehiculoRegistradoPublicacion.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SelectorVehiculoRegistradoPublicacion } from '../src/presentation/components/publicacion/SelectorVehiculoRegistradoPublicacion';
import type { VehiculoConductorDto } from '../src/data/datasources/ViajesApi';

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

const vehiculoBase: VehiculoConductorDto = {
  id: 'vehiculo-1',
  marca_modelo: 'Toyota Corolla',
  marca: 'Toyota',
  modelo: 'Corolla',
  version: null,
  tipo_vehiculo: 'auto',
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
  it('explica cómo continuar cuando no hay vehículos activos', () => {
    render(
      <SelectorVehiculoRegistradoPublicacion
        vehiculos={[]}
        seleccionadoId={null}
        onSeleccionar={jest.fn()}
      />,
    );

    expect(screen.getByText(/No tenés vehículos activos/)).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('explica que la patente debe verificarse y bloquea los vehículos no habilitados', () => {
    const vehiculo = {
      ...vehiculoBase,
      estado_patente: 'pendiente_verificacion' as const,
    };
    render(
      <SelectorVehiculoRegistradoPublicacion
        vehiculos={[vehiculo]}
        seleccionadoId={vehiculo.id}
        onSeleccionar={jest.fn()}
      />,
    );

    expect(screen.getByText(/todavía no están habilitados/)).toBeTruthy();
    const opcion = screen.getByRole('radio', {
      name: /Toyota Corolla.*patente pendiente de verificación/,
    });
    expect(opcion.props.accessibilityState).toEqual({ selected: false, disabled: true });
  });

  it('selecciona un vehículo verificado dentro del grupo accesible', () => {
    const onSeleccionar = jest.fn();
    render(
      <SelectorVehiculoRegistradoPublicacion
        vehiculos={[vehiculoBase]}
        seleccionadoId={null}
        onSeleccionar={onSeleccionar}
      />,
    );

    const grupo = screen.getByTestId('selector-vehiculos-disponibles');
    expect(grupo.props.accessibilityRole).toBe('radiogroup');
    expect(grupo.props.accessibilityLabel).toBe('Vehículos disponibles para publicar');
    expect(screen.getByText('Elegí un vehículo para continuar con la publicación.')).toBeTruthy();
    const opcion = screen.getByRole('radio', { name: /Toyota Corolla, patente AB123CD/ });
    expect(opcion.props.accessibilityState).toEqual({ selected: false, disabled: false });

    fireEvent.press(opcion);
    expect(onSeleccionar).toHaveBeenCalledWith('vehiculo-1');
  });

  it('no permite cambiar el vehículo mientras el paso está deshabilitado', () => {
    const onSeleccionar = jest.fn();
    render(
      <SelectorVehiculoRegistradoPublicacion
        vehiculos={[vehiculoBase]}
        seleccionadoId="vehiculo-1"
        onSeleccionar={onSeleccionar}
        deshabilitado
      />,
    );

    const opcion = screen.getByRole('radio', { name: /Toyota Corolla, patente AB123CD/ });
    expect(opcion.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(opcion);
    expect(onSeleccionar).not.toHaveBeenCalled();
  });
});
