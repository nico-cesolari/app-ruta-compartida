// Archivo: mobile/__tests__/ModalDetalleViajeInicio.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { Ride } from '../src/modules/viajes';
import { ModalDetalleViajeInicio } from '../src/presentation/components/inicio/ModalDetalleViajeInicio';

jest.mock('../src/presentation/components/Icono', () => ({ Icono: () => null }));

jest.mock('../src/presentation/components/HojaInferior', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    HojaInferior: ({ children, style }: { children: React.ReactNode; style?: object }) =>
      React.createElement(View, { style }, children),
  };
});

const viajeBase: Ride = {
  id: 'viaje-detalle',
  conductor: 'María López',
  conductorId: 'conductor-2',
  origen: 'Villa María',
  destino: 'Córdoba',
  salida: '09:00',
  fechaSalidaISO: '2099-01-01T12:00:00-03:00',
  estado: 'programado',
  asientosLibres: 2,
  precio: 4500,
  aceptaPaquetes: false,
  valoracion: 4.8,
};

function renderDetalle(overrides: Partial<React.ComponentProps<typeof ModalDetalleViajeInicio>> = {}) {
  const onAbrirReserva = jest.fn();
  const onSolicitarPaquete = jest.fn();
  const onCerrar = jest.fn();
  render(
    <ModalDetalleViajeInicio
      viaje={viajeBase}
      usuarioId="pasajero-1"
      paddingSuperior={0}
      onCerrar={onCerrar}
      onAbrirPerfilPublico={jest.fn()}
      onAbrirReserva={onAbrirReserva}
      onSolicitarPaquete={onSolicitarPaquete}
      {...overrides}
    />,
  );
  return { onAbrirReserva, onSolicitarPaquete, onCerrar };
}

describe('ModalDetalleViajeInicio', () => {
  it('explica el modo de solo consulta y no ofrece una reserva', () => {
    renderDetalle({ soloConsulta: true });

    expect(screen.getByText('Solo consulta')).toBeTruthy();
    expect(screen.getByText(/No se puede solicitar una reserva/)).toBeTruthy();
    expect(screen.getByLabelText(
      'Solo consulta. Este detalle no permite elegir asientos ni solicitar reservas.',
    ).props.accessibilityRole).toBe('text');
    expect(screen.queryByRole('button', { name: 'Elegir asientos para este viaje' })).toBeNull();
  });

  it('identifica el viaje propio y bloquea la reserva desde el detalle', () => {
    const viajePropio = { ...viajeBase, conductorId: 'usuario-actual' };
    const { onAbrirReserva } = renderDetalle({
      viaje: viajePropio,
      usuarioId: 'usuario-actual',
    });

    expect(screen.getAllByText('Este es tu viaje').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText('Este es tu viaje').props.accessibilityRole).toBe('text');
    expect(screen.getByText(/PRECIO DE TU PUBLICACIÓN/i)).toBeTruthy();
    expect(screen.getByText('$4.500')).toBeTruthy();
    expect(screen.queryByRole('button', {
      name: 'Este es tu viaje. No podés reservarlo como pasajero.',
    })).toBeNull();
    expect(onAbrirReserva).not.toHaveBeenCalled();
  });

  it('permite solicitar el envío de un paquete desde el detalle del viaje', () => {
    const viajeConPaquetes = { ...viajeBase, aceptaPaquetes: true };
    const { onSolicitarPaquete, onCerrar } = renderDetalle({ viaje: viajeConPaquetes });
    const boton = screen.getByRole('button', {
      name: 'Solicitar el envío de un paquete en el viaje de Villa María a Córdoba',
    });
    fireEvent.press(boton);
    expect(onSolicitarPaquete).toHaveBeenCalledWith(viajeConPaquetes);
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  it('no ofrece envíos cuando el viaje no acepta paquetes', () => {
    const { queryByText } = renderDetalle();
    expect(queryByText('Enviar un paquete')).toBeNull();
  });

  it('permite continuar a la selección de asientos para un pasajero', () => {
    const { onAbrirReserva, onCerrar } = renderDetalle();

    const boton = screen.getByRole('button', { name: 'Elegir asientos para este viaje' });
    expect(boton.props.accessibilityState.disabled).toBe(false);
    fireEvent.press(boton);

    expect(onAbrirReserva).toHaveBeenCalledWith(viajeBase);
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });
});
