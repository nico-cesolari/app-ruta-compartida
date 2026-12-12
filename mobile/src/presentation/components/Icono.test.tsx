// Archivo: mobile/src/presentation/components/Icono.test.tsx
import React from 'react';
import { render } from '@testing-library/react-native';
import { Ticket } from 'lucide-react-native';
import { Icono } from './Icono';

describe('Icono de reservas', () => {
  it('usa un ticket compacto de línea, legible al tamaño de la navegación', () => {
    const { UNSAFE_getByType } = render(
      <Icono nombre="ticket" tamano={21} color="#A64B00" />,
    );
    const ticket = UNSAFE_getByType(Ticket);

    expect(ticket.props).toMatchObject({
      size: 21,
      color: '#A64B00',
      strokeWidth: 2.1,
      accessibilityLabel: 'Ticket de reserva',
    });
  });
});
