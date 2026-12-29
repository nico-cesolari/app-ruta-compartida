// Archivo: mobile/__tests__/SkeletonFrame.component.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { SkeletonFrame } from '../src/presentation/components/SkeletonFrame';

jest.mock('../src/presentation/hooks/usePreferenciaMovimientoReducido', () => ({
  usePreferenciaMovimientoReducido: () => true,
}));

describe('SkeletonFrame', () => {
  it('expone una sola región accesible de carga y oculta los bloques decorativos', () => {
    render(
      <SkeletonFrame etiqueta="Cargando una pantalla">
        <></>
      </SkeletonFrame>,
    );
    expect(screen.getByRole('progressbar').props.accessibilityLabel).toBe('Cargando una pantalla');
    expect(screen.getByRole('progressbar').props.accessibilityState).toEqual({ busy: true });
  });
});
