// Archivo: mobile/__tests__/ErrorBoundaryAplicacion.test.tsx
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';
import { ErrorBoundaryAplicacion } from '../src/presentation/components/errors/ErrorBoundaryAplicacion';

describe('ErrorBoundaryAplicacion', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('aísla un error de renderizado y ofrece una acción de recuperación', () => {
    let provocarError = true;
    const Pantalla = () => {
      if (provocarError) throw new Error('detalle interno que no debe mostrarse');
      return <Text>Contenido recuperado</Text>;
    };

    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    const pantalla = render(
      <ErrorBoundaryAplicacion>
        <Pantalla />
      </ErrorBoundaryAplicacion>,
    );

    expect(pantalla.getByText('Tuvimos un problema inesperado')).toBeTruthy();
    expect(pantalla.queryByText('detalle interno que no debe mostrarse')).toBeNull();

    provocarError = false;
    fireEvent.press(pantalla.getByLabelText('Reintentar'));

    expect(pantalla.getByText('Contenido recuperado')).toBeTruthy();
  });

  it('muestra el contenido normalmente cuando no hay errores', () => {
    const pantalla = render(
      <ErrorBoundaryAplicacion>
        <Text>Inicio de Ruta Compartida</Text>
      </ErrorBoundaryAplicacion>,
    );

    expect(pantalla.getByText('Inicio de Ruta Compartida')).toBeTruthy();
  });
});
