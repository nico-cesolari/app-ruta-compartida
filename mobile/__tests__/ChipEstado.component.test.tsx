// Archivo: mobile/__tests__/ChipEstado.component.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ChipEstado } from '../src/presentation/components/ChipEstado';

jest.mock('../src/presentation/components/Icono', () => ({ Icono: () => null }));

describe('ChipEstado', () => {
  it.each([
    ['publicado', 'Publicado'],
    ['en_curso', 'En curso'],
    ['pendiente', 'Pendiente'],
    ['cancelada', 'Cancelada'],
    ['verificado', 'Verificado'],
    ['conductor_nuevo', 'Conductor nuevo'],
  ] as const)('presenta %s con etiqueta accesible', (estado, etiqueta) => {
    render(<ChipEstado estado={estado} />);
    expect(screen.getByLabelText(etiqueta)).toBeTruthy();
    expect(screen.getByText(etiqueta)).toBeTruthy();
  });

  it('permite adaptar el texto sin perder el estado semántico', () => {
    render(<ChipEstado estado="pendiente" etiqueta="Solicitud enviada" compacto />);
    expect(screen.getByLabelText('Solicitud enviada')).toBeTruthy();
  });
});
