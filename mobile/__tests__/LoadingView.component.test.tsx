// Archivo: mobile/__tests__/LoadingView.component.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { LoadingView } from '../src/presentation/components/LoadingView';

jest.mock('../src/presentation/components/marca/LogoPin', () => ({
  LogoPin: () => null,
}));

describe('LoadingView', () => {
  it('anuncia el mensaje y el detalle como una carga activa', () => {
    render(
      <LoadingView
        mensaje="Buscando viajes"
        detalle="Estamos consultando rutas disponibles."
      />,
    );

    const progreso = screen.getByRole('progressbar');
    expect(progreso.props.accessibilityLabel).toBe(
      'Buscando viajes. Estamos consultando rutas disponibles.',
    );
    expect(progreso.props.accessibilityState).toEqual({ busy: true });
    expect(progreso.props.accessibilityLiveRegion).toBe('polite');
  });

  it('usa un texto útil para la búsqueda cuando no se especifica un mensaje', () => {
    render(<LoadingView modo="buscando" />);

    expect(screen.getByRole('progressbar').props.accessibilityLabel).toContain(
      'Buscando opciones.',
    );
  });
});
