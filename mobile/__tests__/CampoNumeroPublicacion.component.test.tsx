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
  it('ingresa el importe desde los centavos a medida que se escriben los dígitos', () => {
    const onChange = jest.fn();
    const props = {
      placeholder: '0,00',
      accessibilityLabel: 'Precio por asiento',
      permitirDecimales: true,
      maxDecimales: 2,
      modoCentavos: true,
      onChange,
    };

    const { rerender } = render(
      <CampoNumeroPublicacion {...props} value="" />,
    );
    const campo = screen.getByLabelText('Precio por asiento');

    fireEvent.changeText(campo, '1');
    expect(onChange).toHaveBeenLastCalledWith('0.01');

    rerender(<CampoNumeroPublicacion {...props} value="0,01" />);
    fireEvent.changeText(campo, '0,012');
    expect(onChange).toHaveBeenLastCalledWith('0.12');

    rerender(<CampoNumeroPublicacion {...props} value="0,12" />);
    fireEvent.changeText(campo, '0,123');
    expect(onChange).toHaveBeenLastCalledWith('1.23');

    rerender(<CampoNumeroPublicacion {...props} value="1,23" />);
    fireEvent.changeText(campo, '1,234');
    expect(onChange).toHaveBeenLastCalledWith('12.34');
  });

  it('limita a 12 dígitos el importe ingresado desde centavos', () => {
    const onChange = jest.fn();
    render(
      <CampoNumeroPublicacion
        value=""
        placeholder="0,00"
        accessibilityLabel="Precio por asiento"
        permitirDecimales
        maxDecimales={2}
        modoCentavos
        onChange={onChange}
      />,
    );

    fireEvent.changeText(screen.getByLabelText('Precio por asiento'), '1234567890123');
    expect(onChange).toHaveBeenCalledWith('1234567890.12');
  });

});
