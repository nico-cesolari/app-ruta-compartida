// Archivo: mobile/__tests__/SeccionesConductorInicio.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SeccionesConductorInicio } from '../src/presentation/components/inicio/SeccionesConductorInicio';
import { IdiomaProvider } from '../src/presentation/context/IdiomaContext';


function renderConIdioma(elemento: React.ReactElement) {
  const envolver = (contenido: React.ReactElement) => (
    <IdiomaProvider>{contenido}</IdiomaProvider>
  );
  const pantalla = render(envolver(elemento));
  return {
    ...pantalla,
    rerender: (nuevoElemento: React.ReactElement) => pantalla.rerender(envolver(nuevoElemento)),
  };
}

describe('SeccionesConductorInicio', () => {
  it('presenta dos acciones principales y una fila contextual de alertas', () => {
    renderConIdioma(
      <SeccionesConductorInicio
        onConsultarViajes={jest.fn()}
        onPublicarViaje={jest.fn()}
        onAlertasPasajeros={jest.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /Buscar viajes/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Publicar viaje/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Alertas de pasajeros/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Mis viajes/ })).toBeNull();
  });

  it('muestra el contador de solicitudes pendientes y estado sin pendientes', () => {
    const { rerender } = renderConIdioma(
      <SeccionesConductorInicio
        onConsultarViajes={jest.fn()}
        onPublicarViaje={jest.fn()}
        onAlertasPasajeros={jest.fn()}
        solicitudesPendientes={3}
      />,
    );
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('Tenés pedidos esperando respuesta.')).toBeTruthy();

    rerender(
      <SeccionesConductorInicio
        onConsultarViajes={jest.fn()}
        onPublicarViaje={jest.fn()}
        onAlertasPasajeros={jest.fn()}
        solicitudesPendientes={0}
      />,
    );
    expect(screen.getByText('0')).toBeTruthy();
    expect(screen.getByText('No hay solicitudes por responder.')).toBeTruthy();
  });

  it('no muestra un contador inventado mientras el resumen no llega', () => {
    renderConIdioma(
      <SeccionesConductorInicio
        onConsultarViajes={jest.fn()}
        onPublicarViaje={jest.fn()}
        onAlertasPasajeros={jest.fn()}
        solicitudesPendientes={null}
      />,
    );
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.getByText('Consultá los pedidos que recibiste.')).toBeTruthy();
  });

  it('dirige cada acción a su callback', () => {
    const consultar = jest.fn();
    const publicar = jest.fn();
    const alertas = jest.fn();
    renderConIdioma(
      <SeccionesConductorInicio
        onConsultarViajes={consultar}
        onPublicarViaje={publicar}
        onAlertasPasajeros={alertas}
      />,
    );
    fireEvent.press(screen.getByTestId('driver-consult-trips'));
    fireEvent.press(screen.getByTestId('driver-publish-trip'));
    fireEvent.press(screen.getByTestId('driver-passenger-alerts'));
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(publicar).toHaveBeenCalledTimes(1);
    expect(alertas).toHaveBeenCalledTimes(1);
  });
});
