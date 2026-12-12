// Archivo: mobile/__tests__/SelectorModoViaje.component.test.tsx
import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SelectorModoViaje } from '../src/modules/viajes';

jest.mock('../src/presentation/components/Icono', () => ({ Icono: () => null }));

describe('SelectorModoViaje', () => {
  it('muestra el rol activo y el candado del rol que todavía no está habilitado', () => {
    render(
      <SelectorModoViaje
        rolesHabilitados={['pasajero']}
        modoActivo="pasajero"
        onCambiar={jest.fn()}
      />,
    );
    expect(screen.getByRole('tab', { name: 'Modo pasajero' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Habilitar rol de conductor' })).toBeTruthy();
    expect(screen.queryByText('Abre los requisitos para habilitar conductor: validar una licencia vigente y completar los datos del vehículo.')).toBeNull();
  });

  it('no agrega margen debajo de los roles que separe el saludo', () => {
    render(
      <SelectorModoViaje
        rolesHabilitados={['pasajero']}
        modoActivo="pasajero"
        onCambiar={jest.fn()}
      />,
    );

    const estiloGrupo = StyleSheet.flatten(screen.getByTestId('selector-modo-viaje-grupo').props.style);
    expect(estiloGrupo.marginBottom).toBe(0);
  });

  it('solicita el cambio o la habilitación para la opción elegida', () => {
    const onCambiar = jest.fn();
    render(
      <SelectorModoViaje
        rolesHabilitados={['pasajero']}
        modoActivo="pasajero"
        onCambiar={onCambiar}
      />,
    );
    fireEvent.press(screen.getByRole('tab', { name: 'Habilitar rol de conductor' }));
    expect(onCambiar).toHaveBeenCalledWith('conductor');
  });

  it('desactiva opciones mientras se cargan los roles', () => {
    const onCambiar = jest.fn();
    render(
      <SelectorModoViaje
        rolesHabilitados={[]}
        modoActivo="pasajero"
        cargando
        onCambiar={onCambiar}
      />,
    );
    fireEvent.press(screen.getByRole('tab', { name: 'Habilitar rol de conductor' }));
    expect(onCambiar).not.toHaveBeenCalled();
  });
});
