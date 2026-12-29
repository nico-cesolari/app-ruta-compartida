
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

  it('deja espacio entre el selector y el encabezado', () => {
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

    expect(estiloGrupo.marginBottom).toBeGreaterThan(0);
  });

  it('muestra la cápsula exterior y la píldora que se desliza según el ancho del selector', () => {
    renderConIdioma(
      <SelectorModoViaje
        rolesHabilitados={['pasajero', 'conductor']}
        modoActivo="pasajero"
        onCambiar={jest.fn()}
      />,
    );

    const estiloExterior = StyleSheet.flatten(
      screen.getByTestId('selector-modo-viaje-contenedor').props.style,
    );
    expect(estiloExterior.borderRadius).toBeGreaterThan(0);

    const track = screen.getByTestId('selector-modo-viaje-track');
    fireEvent(track, 'layout', {
      nativeEvent: {
        layout: { x: 0, y: 0, width: 320, height: 52 },
      },
    });

    const indicador = screen.getByTestId('selector-modo-viaje-pildora-activa');
    expect(indicador).toBeTruthy();

    const estiloIndicador = StyleSheet.flatten(indicador.props.style);
    expect(estiloIndicador.width).toBe(160);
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
