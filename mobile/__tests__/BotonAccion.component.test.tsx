// Archivo: mobile/__tests__/BotonAccion.component.test.tsx
import React from 'react';
import { ActivityIndicator } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { BotonAccion } from '../src/presentation/components/BotonAccion';
import { usePreferenciaMovimientoReducido } from '../src/presentation/hooks/usePreferenciaMovimientoReducido';

jest.mock('../src/presentation/hooks/usePreferenciaMovimientoReducido', () => ({
  usePreferenciaMovimientoReducido: jest.fn(),
}));

const mockPreferenciaMovimiento = jest.mocked(usePreferenciaMovimientoReducido);

describe('BotonAccion (componente)', () => {
  beforeEach(() => {
    mockPreferenciaMovimiento.mockReturnValue(false);
  });
  it('muestra el indicador y bloquea la acción mientras carga', () => {
    // Arrange
    const onPress = jest.fn();
    render(<BotonAccion label="Guardar cambios" onPress={onPress} cargando />);

    // Act
    const boton = screen.getByRole('button', { name: 'Guardar cambios' });
    fireEvent.press(boton);

    // Assert
    expect(boton.props.accessibilityState).toEqual({ disabled: true, busy: true });
    expect(screen.UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
    expect(onPress).not.toHaveBeenCalled();
  });

  it('no ejecuta la acción cuando está deshabilitado', () => {
    // Arrange
    const onPress = jest.fn();
    render(<BotonAccion label="Continuar" onPress={onPress} disabled />);

    // Act
    const boton = screen.getByRole('button', { name: 'Continuar' });
    fireEvent.press(boton);

    // Assert
    expect(boton.props.accessibilityState.disabled).toBe(true);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('muestra el brillo cuando el sistema permite movimiento', () => {
    render(<BotonAccion label="Publicar viaje" onPress={jest.fn()} brillo />);

    expect(screen.getByTestId('boton-accion-brillo')).toBeTruthy();
  });

  it('omite el brillo cuando el sistema solicita reducir movimiento', () => {
    mockPreferenciaMovimiento.mockReturnValue(true);
    render(<BotonAccion label="Publicar viaje" onPress={jest.fn()} brillo />);

    expect(screen.queryByTestId('boton-accion-brillo')).toBeNull();
  });

  it('mantiene el brillo apagado mientras se resuelve la preferencia del sistema', () => {
    mockPreferenciaMovimiento.mockReturnValue(null);
    render(<BotonAccion label="Publicar viaje" onPress={jest.fn()} brillo />);

    expect(screen.queryByTestId('boton-accion-brillo')).toBeNull();
  });

  it('deshabilita una acción sin callback y evita el error al tocarla', () => {
    const advertencia = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<BotonAccion label="Continuar" />);

    const boton = screen.getByRole('button', { name: 'Continuar' });
    expect(boton.props.accessibilityState.disabled).toBe(true);

    fireEvent.press(boton);

    expect(advertencia).toHaveBeenCalledWith(
      expect.stringContaining('Continuar'),
    );
    advertencia.mockRestore();
  });
});
