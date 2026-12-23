// Archivo: mobile/__tests__/PanelInicioConductor.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PanelInicioConductor } from '../src/modules/viajes/presentation/PanelInicioConductor';

const propsBase = {
  cargando: false,
  hayResumenDisponible: true,
  proximoViaje: {
    origen: 'Leones',
    destino: 'Córdoba',
    fechaSalida: '2026-11-22T08:00:00-03:00',
  },
  solicitudesPendientes: 2,
  onReintentar: jest.fn(),
  onVerSolicitudes: jest.fn(),
  onVerMisViajes: jest.fn(),
  onPublicarViaje: jest.fn(),
};

describe('PanelInicioConductor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('conserva el resumen visible y permite reintentar si falla una actualización', () => {
    const onReintentar = jest.fn();
    render(
      <PanelInicioConductor
        {...propsBase}
        error="Sin conexión"
        onReintentar={onReintentar}
      />,
    );

    expect(screen.getByText('Leones → Córdoba')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('No pudimos actualizar el resumen')).toBeTruthy();
    expect(screen.getByText('Te mostramos la última información disponible.')).toBeTruthy();
    expect(screen.getByText('Último dato: hay pasajeros esperando respuesta.')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(onReintentar).toHaveBeenCalledTimes(1);
  });

  it('publica un viaje desde la acción principal del inicio', () => {
    const onPublicarViaje = jest.fn();
    render(
      <PanelInicioConductor
        {...propsBase}
        onPublicarViaje={onPublicarViaje}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Publicar un viaje' }));
    expect(onPublicarViaje).toHaveBeenCalledTimes(1);
  });

  it('abre las solicitudes recibidas desde el centro de operaciones', () => {
    const onVerSolicitudes = jest.fn();
    render(
      <PanelInicioConductor
        {...propsBase}
        onVerSolicitudes={onVerSolicitudes}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Revisar solicitudes' }));
    expect(onVerSolicitudes).toHaveBeenCalledTimes(1);
  });

  it('permite ir a la gestión de viajes desde el próximo viaje', () => {
    const onVerMisViajes = jest.fn();
    render(
      <PanelInicioConductor
        {...propsBase}
        onVerMisViajes={onVerMisViajes}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Ver mis viajes' }));
    expect(onVerMisViajes).toHaveBeenCalledTimes(1);
  });

  it('distingue un error inicial de una lista realmente vacía', () => {
    const onReintentar = jest.fn();
    render(
      <PanelInicioConductor
        {...propsBase}
        hayResumenDisponible={false}
        proximoViaje={null}
        solicitudesPendientes={0}
        error="No se pudo actualizar el resumen."
        onReintentar={onReintentar}
      />,
    );

    expect(screen.getByText('No se pudo actualizar el resumen.')).toBeTruthy();
    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.getByText('No pudimos consultar este dato.')).toBeTruthy();
    expect(screen.queryByText('No hay reservas por responder.')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(onReintentar).toHaveBeenCalledTimes(1);
  });

  it('no presenta un total parcial como si fuera completo', () => {
    const onReintentar = jest.fn();
    render(
      <PanelInicioConductor
        {...propsBase}
        solicitudesPendientesCompleto={false}
        onReintentar={onReintentar}
      />,
    );

    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.queryByText('2')).toBeNull();
    expect(screen.getByText('No pudimos consultar todas las solicitudes')).toBeTruthy();
    expect(screen.getByText('El total puede estar incompleto.')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(onReintentar).toHaveBeenCalledTimes(1);
  });

  it('presenta correctamente un resumen actualizado sin solicitudes pendientes', () => {
    render(
      <PanelInicioConductor
        {...propsBase}
        proximoViaje={null}
        solicitudesPendientes={0}
      />,
    );

    expect(screen.getByText('Todavía no tenés un viaje próximo')).toBeTruthy();
    expect(screen.getByText('No hay reservas por responder.')).toBeTruthy();
    expect(screen.getByText('0')).toBeTruthy();
  });
});
