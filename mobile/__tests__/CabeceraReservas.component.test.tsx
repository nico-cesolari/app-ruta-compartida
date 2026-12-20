// Archivo: mobile/__tests__/CabeceraReservas.component.test.tsx

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text, View } from 'react-native';
import { CabeceraReservas } from '../src/modules/reservas/presentation/components/CabeceraReservas';
import { IdiomaProvider } from '../src/presentation/context/IdiomaContext';

jest.mock('../src/presentation/components/Encabezado', () => {
  const ReactMock = require('react');
  const { Pressable: PressableMock, Text: TextMock, View: ViewMock } = require('react-native');

  return {
    Encabezado: ({
      titulo,
      subtitulo,
      onVolver,
    }: {
      titulo: string;
      subtitulo: string;
      onVolver?: () => void;
    }) =>
      ReactMock.createElement(
        ViewMock,
        null,
        ReactMock.createElement(TextMock, null, titulo),
        ReactMock.createElement(TextMock, null, subtitulo),
        onVolver
          ? ReactMock.createElement(
              PressableMock,
              {
                onPress: onVolver,
                accessibilityRole: 'button',
                accessibilityLabel: 'Volver',
              },
              ReactMock.createElement(TextMock, null, 'Volver'),
            )
          : null,
      ),
  };
});

function renderConIdioma(elemento: React.ReactElement) {
  return render(<IdiomaProvider>{elemento}</IdiomaProvider>);
}

const opcionesBase = {
  dentroTab: true,
  vista: 'mias' as const,
  errorReservas: null,
  cerrarErrorReservas: jest.fn(),
  reintentarReservas: jest.fn(),
  errorPaquetes: null,
  cerrarErrorPaquetes: jest.fn(),
  reintentarPaquetes: jest.fn(),
  cargando: false,
  datosInicialesCargados: true,
};

describe('CabeceraReservas', () => {
  it('muestra el encabezado de Mis reservas sin pestañas adicionales', () => {
    const { getByText, queryByText } = renderConIdioma(
      <CabeceraReservas {...opcionesBase} />,
    );

    expect(getByText('Mis reservas')).toBeTruthy();
    expect(queryByText('Solicitudes recibidas')).toBeNull();
  });

  it('presenta el estado de carga inicial sin bloquear errores recuperables', () => {
    const { getByText } = renderConIdioma(
      <CabeceraReservas
        {...opcionesBase}
        cargando
        datosInicialesCargados={false}
        errorReservas="No se pudieron cargar las reservas."
      />,
    );

    expect(getByText('No se pudieron cargar las reservas.')).toBeTruthy();

    const indicadorCarga = screen.getByRole('progressbar', {
      name: 'Cargando tus reservas…',
    });

    expect(indicadorCarga.props.accessibilityState).toEqual({
      busy: true,
    });
  });

  it('presenta un título contextual en la bandeja recibida', () => {
    const { getByText } = renderConIdioma(
      <CabeceraReservas {...opcionesBase} vista="recibidas" />,
    );

    expect(getByText('Solicitudes de tus viajes')).toBeTruthy();
    expect(getByText('Respondé a quienes quieren viajar con vos')).toBeTruthy();
  });

  it('muestra Solicitudes en la pantalla del conductor', () => {
    const { getByText, queryByText } = renderConIdioma(
      <CabeceraReservas
        {...opcionesBase}
        modoConductor
      />,
    );

    expect(getByText('Solicitudes')).toBeTruthy();
    expect(getByText('Gestioná las reservas de tus viajes')).toBeTruthy();
    expect(queryByText('Mis reservas')).toBeNull();
    expect(queryByText('Solicitudes recibidas')).toBeNull();
  });

  it('muestra Solicitud y su subtítulo cuando se abre un detalle', () => {
    const { getByText, queryByText } = renderConIdioma(
      <CabeceraReservas
        {...opcionesBase}
        modoConductor
        detalleConductorAbierto
      />,
    );

    expect(getByText('Solicitud')).toBeTruthy();
    expect(getByText('Pasajeros, horarios y puntos de encuentro.')).toBeTruthy();
    expect(queryByText('Solicitudes')).toBeNull();
    expect(queryByText('Gestioná las reservas de tus viajes')).toBeNull();
  });

  it('permite volver desde el detalle aunque la pantalla esté dentro de una pestaña', () => {
    const onVolver = jest.fn();

    const { getByRole } = renderConIdioma(
      <CabeceraReservas
        {...opcionesBase}
        dentroTab
        modoConductor
        detalleConductorAbierto
        onVolver={onVolver}
      />,
    );

    fireEvent.press(getByRole('button', { name: 'Volver' }));

    expect(onVolver).toHaveBeenCalledTimes(1);
  });

  it('no muestra el botón Volver en la pantalla principal dentro de una pestaña', () => {
    const onVolver = jest.fn();

    const { queryByRole } = renderConIdioma(
      <CabeceraReservas
        {...opcionesBase}
        dentroTab
        onVolver={onVolver}
      />,
    );

    expect(queryByRole('button', { name: 'Volver' })).toBeNull();
    expect(onVolver).not.toHaveBeenCalled();
  });
});