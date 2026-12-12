// Archivo: mobile/__tests__/CabeceraReservas.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { CabeceraReservas } from '../src/modules/reservas/presentation/components/CabeceraReservas';
import { IdiomaProvider } from '../src/presentation/context/IdiomaContext';

jest.mock('../src/presentation/components/Encabezado', () => {
  const ReactMock = require('react');
  const { Text, View } = require('react-native');
  return {
    Encabezado: ({ titulo, subtitulo }: { titulo: string; subtitulo: string }) =>
      ReactMock.createElement(
        View,
        null,
        ReactMock.createElement(Text, null, titulo),
        ReactMock.createElement(Text, null, subtitulo),
      ),
  };
});


function renderConIdioma(elemento: React.ReactElement) {
  return render(<IdiomaProvider>{elemento}</IdiomaProvider>);
}

const opcionesBase = {
  dentroTab: true,
  vista: 'mias' as const,
  cambiarVista: jest.fn(),
  mostrarTabs: true,
  cantidadMisSolicitudes: 4,
  cantidadSolicitudesPendientes: 2,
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
  it('muestra las bandejas y delega el cambio de pestaña', () => {
    const cambiarVista = jest.fn();
    const { getByLabelText, getByText, getAllByText } = renderConIdioma(
      <CabeceraReservas {...opcionesBase} cambiarVista={cambiarVista} />,
    );

    expect(getAllByText('Mis reservas').length).toBeGreaterThan(0);
    expect(getByText('Solicitudes recibidas')).toBeTruthy();
    expect(getByText('4')).toBeTruthy();
    expect(getByText('2')).toBeTruthy();

    fireEvent.press(getByLabelText('Solicitudes recibidas, 2 elementos'));
    expect(cambiarVista).toHaveBeenCalledWith('recibidas');
  });

  it('oculta las pestañas cuando el usuario no tiene ambos roles', () => {
    const { queryByLabelText } = renderConIdioma(
      <CabeceraReservas {...opcionesBase} mostrarTabs={false} />,
    );

    expect(queryByLabelText('Mis reservas, 4 elementos')).toBeNull();
    expect(queryByLabelText('Solicitudes recibidas, 2 elementos')).toBeNull();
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

    expect(getByText('Cargando tus reservas…')).toBeTruthy();
    expect(getByText('No se pudieron cargar las reservas.')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Cargando tus reservas…' }).props.accessibilityState)
      .toEqual({ busy: true });
  });

  it('presenta un título contextual en la bandeja recibida', () => {
    const { getByText } = renderConIdioma(
      <CabeceraReservas {...opcionesBase} vista="recibidas" />,
    );

    expect(getByText('Solicitudes de tus viajes')).toBeTruthy();
    expect(getByText('Respondé a quienes quieren viajar con vos')).toBeTruthy();
  });
});


  it('no muestra insignias de cantidad cuando ambas bandejas están vacías', () => {
    const { queryByText, getByText, getByLabelText } = renderConIdioma(
      <CabeceraReservas
        {...opcionesBase}
        cantidadMisSolicitudes={0}
        cantidadSolicitudesPendientes={0}
      />,
    );

    expect(getByText('Mis reservas')).toBeTruthy();
    expect(getByText('Solicitudes recibidas')).toBeTruthy();
    expect(queryByText('0')).toBeNull();
    expect(getByLabelText('Mis reservas, 0 elementos')).toBeTruthy();
    expect(getByLabelText('Solicitudes recibidas, 0 elementos')).toBeTruthy();
  });
