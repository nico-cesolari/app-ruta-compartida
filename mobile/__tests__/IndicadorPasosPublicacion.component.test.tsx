// Archivo: mobile/__tests__/IndicadorPasosPublicacion.component.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { IndicadorPasosPublicacion } from '../src/presentation/components/publicacion/IndicadorPasosPublicacion';

jest.mock('../src/presentation/components/Icono', () => ({ Icono: () => null }));

describe('IndicadorPasosPublicacion', () => {
  it('expone el progreso actual y distingue etapas completadas', () => {
    render(<IndicadorPasosPublicacion paso={2} />);
    expect(screen.getByText('PUBLICAR VIAJE')).toBeTruthy();
    expect(screen.getByText('Paso 2 de 4')).toBeTruthy();
    expect(screen.getByLabelText('Paso 2 de 4').props.accessibilityValue).toEqual({ min: 1, max: 4, now: 2 });
    expect(screen.getByText('Vehículo y precio')).toBeTruthy();
    expect(screen.getByText('Ruta').props.accessibilityLabel).toBe('Paso 1: Ruta. Completado');
  });
  it('representa las etapas de cierre y revisión', () => {
    render(<IndicadorPasosPublicacion paso={4} />);
    expect(screen.getByText('Paso 4 de 4')).toBeTruthy();
    expect(screen.getByText('Revisar').props.accessibilityLabel).toBe('Paso 4: Revisar. Paso actual');
    expect(screen.getByText('REVISIÓN')).toBeTruthy();
    expect(screen.queryByText('EN CURSO')).toBeNull();
    expect(screen.getByText('Condiciones').props.accessibilityLabel).toBe('Paso 3: Condiciones. Completado');
  });
  it('representa el primer paso sin marcar etapas pendientes como completadas', () => {
    render(<IndicadorPasosPublicacion paso={1} />);
    expect(screen.getByText('Paso 1 de 4')).toBeTruthy();
    expect(screen.getByText('Condiciones').props.accessibilityLabel).toBe('Paso 3: Condiciones. Pendiente');
  });
});
