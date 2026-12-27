// Archivo: mobile/__tests__/PanelInicioConductor.component.test.tsx
import React from 'react';
import { fireEvent, render as renderBase, screen } from '@testing-library/react-native';
import { IdiomaProvider } from '../src/presentation/context/IdiomaContext';
import { PanelInicioConductor } from '../src/modules/viajes/presentation/PanelInicioConductor';

const render = (ui: React.ReactElement) => renderBase(<IdiomaProvider>{ui}</IdiomaProvider>);

const crearProps = (overrides = {}) => ({
  cargando: false,
  hayResumenDisponible: true,
  proximoViaje: null,
  solicitudesPendientes: 3,
  solicitudesPendientesCompleto: true,
  onReintentar: jest.fn(),
  onVerSolicitudes: jest.fn(),
  onVerMisViajes: jest.fn(),
  onPublicarViaje: jest.fn(),
  ...overrides,
});

describe('PanelInicioConductor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('muestra las dos acciones principales con el resumen de solicitudes', () => {
    render(<PanelInicioConductor {...crearProps()} />);

    expect(screen.getByText('Publicar viaje')).toBeTruthy();
    expect(screen.getByText('Ofrecé un viaje')).toBeTruthy();
    expect(screen.getByText('Mis solicitudes')).toBeTruthy();
    expect(screen.getByText('Esperan tu respuesta')).toBeTruthy();
    expect(screen.queryByText('3 pendientes')).toBeNull();
    expect(screen.queryByText('3')).toBeNull();
    expect(screen.getByTestId('driver-home-publish-plus-circle')).toBeTruthy();
    expect(screen.getByTestId('driver-home-requests-icon')).toBeTruthy();
    expect(screen.getByText('Publicar viaje').props.numberOfLines).toBe(1);
    expect(screen.getByText('Mis solicitudes').props.numberOfLines).toBe(1);
  });

  it('abre la publicación desde la primera tarjeta', () => {
    const onPublicarViaje = jest.fn();
    render(<PanelInicioConductor {...crearProps({ onPublicarViaje })} />);

    fireEvent.press(screen.getByTestId('driver-home-publish'));
    expect(onPublicarViaje).toHaveBeenCalledTimes(1);
  });

  it('abre las solicitudes recibidas desde la segunda tarjeta', () => {
    const onVerSolicitudes = jest.fn();
    render(<PanelInicioConductor {...crearProps({ onVerSolicitudes })} />);

    fireEvent.press(screen.getByTestId('driver-home-requests'));
    expect(onVerSolicitudes).toHaveBeenCalledTimes(1);
  });

  it('no presenta un total parcial como si fuera completo', () => {
    render(<PanelInicioConductor {...crearProps({ solicitudesPendientesCompleto: false })} />);

    expect(screen.getByText('Ver solicitudes')).toBeTruthy();
    expect(screen.queryByText('3 pendientes')).toBeNull();
    expect(screen.queryByText('3')).toBeNull();
  });

  it('muestra cero solicitudes cuando el resumen completo no tiene pendientes', () => {
    render(<PanelInicioConductor {...crearProps({ solicitudesPendientes: 0 })} />);

    expect(screen.getByText('Sin solicitudes')).toBeTruthy();
    expect(screen.queryByText('0 pendientes')).toBeNull();
    expect(screen.queryByText('0')).toBeNull();
  });

  it('mantiene el acceso y muestra el estado de carga al consultar el resumen', () => {
    render(<PanelInicioConductor {...crearProps({
      cargando: true,
      hayResumenDisponible: false,
      solicitudesPendientes: 0,
    })} />);

    expect(screen.getByTestId('driver-home-publish')).toBeTruthy();
    expect(screen.getByTestId('driver-home-requests')).toBeTruthy();
    expect(screen.getAllByText('Consultando…').length).toBeGreaterThan(0);
  });
});
