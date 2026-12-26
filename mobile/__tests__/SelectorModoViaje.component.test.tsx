
// Archivo: mobile/__tests__/SelectorModoViaje.component.test.tsx
import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SelectorModoViaje } from '../src/modules/viajes';
import { IdiomaProvider } from '../src/presentation/context/IdiomaContext';

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

function renderConIdioma(elemento: React.ReactElement) {
  return render(
    <IdiomaProvider>
      {elemento}
    </IdiomaProvider>,
  );
}

const etiquetaPasajero = 'Pasajero';
const etiquetaConductorBloqueado = 'Conductor sin habilitar. Requiere habilitación';

describe('SelectorModoViaje', () => {
  it('muestra el rol activo y el candado del rol que todavía no está habilitado', () => {
    renderConIdioma(
      <SelectorModoViaje
        rolesHabilitados={['pasajero']}
        modoActivo="pasajero"
        onCambiar={jest.fn()}
      />,
    );

    expect(
      screen.getByRole('tab', { name: etiquetaPasajero }),
    ).toBeTruthy();

    expect(
      screen.getByRole('tab', { name: etiquetaConductorBloqueado }),
    ).toBeTruthy();

    expect(
      screen.queryByText(
        'Abre los requisitos para habilitar conductor: validar una licencia vigente y completar los datos del vehículo.',
      ),
    ).toBeNull();
  });

  it('no agrega margen debajo de los roles que separe el saludo', () => {
    renderConIdioma(
      <SelectorModoViaje
        rolesHabilitados={['pasajero']}
        modoActivo="pasajero"
        onCambiar={jest.fn()}
      />,
    );

    const estiloGrupo = StyleSheet.flatten(
      screen.getByTestId('selector-modo-viaje-grupo').props.style,
    );

    expect(estiloGrupo.marginBottom).toBe(0);
  });

  it('no cambia al rol bloqueado y avisa que debe habilitarlo', () => {
    const onCambiar = jest.fn();
    const onRolBloqueado = jest.fn();

    renderConIdioma(
      <SelectorModoViaje
        rolesHabilitados={['pasajero']}
        modoActivo="pasajero"
        onCambiar={onCambiar}
        onRolBloqueado={onRolBloqueado}
      />,
    );

    fireEvent.press(
      screen.getByRole('tab', { name: etiquetaConductorBloqueado }),
    );

    expect(onCambiar).not.toHaveBeenCalled();
    expect(onRolBloqueado).toHaveBeenCalledWith('conductor');
  });

  it('permite cambiar a Conductor cuando el rol está habilitado', () => {
    const onCambiar = jest.fn();

    renderConIdioma(
      <SelectorModoViaje
        rolesHabilitados={['pasajero', 'conductor']}
        modoActivo="pasajero"
        onCambiar={onCambiar}
      />,
    );

    fireEvent.press(screen.getAllByRole('tab')[1]);

    expect(onCambiar).toHaveBeenCalledWith('conductor');
  });

  it('desactiva las opciones mientras se cargan los roles', () => {
    const onCambiar = jest.fn();

    renderConIdioma(
      <SelectorModoViaje
        rolesHabilitados={['pasajero']}
        modoActivo="pasajero"
        cargando
        onCambiar={onCambiar}
      />,
    );

    fireEvent.press(
      screen.getByRole('tab', { name: etiquetaConductorBloqueado }),
    );

    expect(onCambiar).not.toHaveBeenCalled();
  });
});
