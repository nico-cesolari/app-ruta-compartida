// Archivo: mobile/__tests__/SkeletonTarjetaReserva.component.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { SkeletonListaReservas } from '../src/modules/reservas/presentation/components/SkeletonTarjetaReserva';

describe('SkeletonListaReservas', () => {
  it('renderiza dos tarjetas con estructura de reserva', () => {
    render(<SkeletonListaReservas cantidad={2} />);
    expect(screen.getByTestId('skeleton-tarjeta-reserva-1')).toBeTruthy();
    expect(screen.getByTestId('skeleton-tarjeta-reserva-2')).toBeTruthy();
  });

  it('limita la cantidad de tarjetas para conservar una carga contenida', () => {
    render(<SkeletonListaReservas cantidad={99} />);
    expect(screen.getAllByTestId(/skeleton-tarjeta-reserva-/)).toHaveLength(4);
  });
});
