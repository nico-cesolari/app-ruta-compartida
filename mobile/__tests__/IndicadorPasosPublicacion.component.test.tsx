// Archivo: mobile/__tests__/IndicadorPasosPublicacion.component.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { IndicadorPasosPublicacion } from '../src/presentation/components/publicacion/IndicadorPasosPublicacion';

describe('IndicadorPasosPublicacion', () => {
  it('presenta el recorrido y la fecha como primera etapa', () => {
    render(<IndicadorPasosPublicacion paso={1} />);
    const progreso = screen.getByRole('progressbar', { name: 'Paso 1 de 3: Recorrido y fecha' });
    expect(progreso.props.accessibilityValue).toEqual({ min: 1, max: 3, now: 1 });
    expect(screen.getByText('Recorrido y fecha')).toBeTruthy();
    expect(screen.getByText('Definí origen, destino y cuándo vas a viajar.')).toBeTruthy();
    expect(screen.getByText('Paso 1 de 3')).toBeTruthy();
  });

  it('presenta el vehículo y precio como segunda etapa', () => {
    render(<IndicadorPasosPublicacion paso={2} />);
    expect(screen.getByRole('progressbar', { name: 'Paso 2 de 3: Vehículo y precio' })).toBeTruthy();
    expect(screen.getByText('Vehículo y precio')).toBeTruthy();
    expect(screen.getByText('Elegí el vehículo, las plazas y cuánto cobrar.')).toBeTruthy();
    expect(screen.getByText('EN CURSO')).toBeTruthy();
  });

  it('marca las condiciones como última etapa y mantiene el flujo en tres pasos', () => {
    render(<IndicadorPasosPublicacion paso={3} />);
    expect(screen.getByRole('progressbar', { name: 'Paso 3 de 3: Condiciones del viaje' })).toBeTruthy();
    expect(screen.getByText('Condiciones del viaje')).toBeTruthy();
    expect(screen.getByText('ÚLTIMA')).toBeTruthy();
    expect(screen.queryByText('REVISIÓN')).toBeNull();
  });
});
