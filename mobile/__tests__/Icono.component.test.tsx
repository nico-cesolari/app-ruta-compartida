// Archivo: mobile/__tests__/Icono.component.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Icono } from '../src/presentation/components/Icono';

describe('Icono: auto', () => {
  it('usa el glifo clásico de Font Awesome para el automóvil', () => {
    render(<Icono nombre="car" tamano={22} color="#88A7F5" />);
    const icono = screen.UNSAFE_getByType(FontAwesome);
    expect(icono.props.name).toBe('car');
    expect(icono.props.size).toBe(22);
    expect(icono.props.color).toBe('#88A7F5');
  });

  it('mantiene compatible el alias anterior car-front con el mismo glifo', () => {
    render(<Icono nombre="car-front" />);
    expect(screen.UNSAFE_getByType(FontAwesome).props.name).toBe('car');
  });
});
