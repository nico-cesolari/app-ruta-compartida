// Archivo: mobile/__tests__/CampoNumeroPublicacion.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { CampoNumeroPublicacion } from '../src/presentation/components/publicacion/CampoNumeroPublicacion';

describe('CampoNumeroPublicacion', () => {
  it('notifica qué campo recibió el foco para mantenerlo visible al abrir el teclado', () => {
    const onCampoEnfocado = jest.fn();

    render(
      <CampoNumeroPublicacion
        value=""
        placeholder="Ej. 4"
        accessibilityLabel="Lugares disponibles"
        onChange={jest.fn()}
        onCampoEnfocado={onCampoEnfocado}
      />,
    );

    fireEvent(screen.getByLabelText('Lugares disponibles'), 'focus', {
      nativeEvent: { target: 42 },
    });

    expect(onCampoEnfocado).toHaveBeenCalledWith(42);
  });

  it('sigue permitiendo coma decimal y normaliza el valor para el modelo', () => {
    const onChange = jest.fn();

    render(
      <CampoNumeroPublicacion
        value=""
        placeholder="Ej. 2500"
        accessibilityLabel="Precio por asiento"
        permitirDecimales
        onChange={onChange}
      />,
    );

    fireEvent.changeText(screen.getByLabelText('Precio por asiento'), '12,50');
    expect(onChange).toHaveBeenCalledWith('12.50');
  });
});
