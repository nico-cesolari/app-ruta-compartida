// Archivo: mobile/__tests__/AccionesSolicitudReservaInicio.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccionesSolicitudReservaInicio } from '../src/presentation/components/reservas/AccionesSolicitudReservaInicio';

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

describe('AccionesSolicitudReservaInicio', () => {
  it('permite quitar todos los asientos elegidos antes de continuar', () => {
    const onLimpiarAsientos = jest.fn();
    render(
      <AccionesSolicitudReservaInicio
        paso={1}
        enviando={false}
        cantidadSeleccionada={2}
        asientosDisponibles={3}
        precioPorAsiento={4500}
        error={null}
        pasajerosListosParaEnviar
        onLimpiarAsientos={onLimpiarAsientos}
        onVolver={jest.fn()}
        onContinuar={jest.fn()}
        onReservar={jest.fn()}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Quitar asientos seleccionados' }));

    expect(onLimpiarAsientos).toHaveBeenCalledTimes(1);
  });

  it('no permite limpiar mientras se está enviando la reserva', () => {
    const onLimpiarAsientos = jest.fn();
    render(
      <AccionesSolicitudReservaInicio
        paso={1}
        enviando
        cantidadSeleccionada={1}
        asientosDisponibles={2}
        precioPorAsiento={4500}
        error={null}
        pasajerosListosParaEnviar
        onLimpiarAsientos={onLimpiarAsientos}
        onVolver={jest.fn()}
        onContinuar={jest.fn()}
        onReservar={jest.fn()}
      />,
    );

    const limpiar = screen.getByRole('button', { name: 'Quitar asientos seleccionados' });
    expect(limpiar.props.accessibilityState?.disabled ?? limpiar.props.disabled).toBe(true);
    fireEvent.press(limpiar);
    expect(onLimpiarAsientos).not.toHaveBeenCalled();
  });
});
