// Archivo: mobile/__tests__/CampoTexto.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { CampoTexto } from '../src/presentation/components/CampoTexto';

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

jest.mock('../src/presentation/context/TemaContext', () => ({
  useTema: () => ({
    palette: {
      text: '#243047',
      dangerBg: '#FEECEB',
      danger: '#B42318',
      primarySoft: '#FFF0DF',
      primaryAction: '#A8430D',
      success: '#157347',
      successBg: '#E8F5EC',
      surface: '#FFFFFF',
      border: '#E2E8F0',
      textMuted: '#667085',
    },
  }),
}));

describe('CampoTexto', () => {
  it('respeta defaultValue sin forzar el campo a modo controlado', () => {
    const onChangeText = jest.fn();
    render(
      <CampoTexto
        etiqueta="Correo"
        defaultValue="persona@ejemplo.com"
        onChangeText={onChangeText}
      />,
    );

    const campo = screen.getByLabelText('Correo');
    expect(campo.props.defaultValue).toBe('persona@ejemplo.com');
    expect(campo.props.value).toBeUndefined();

    fireEvent.changeText(campo, 'nuevo@ejemplo.com');
    expect(onChangeText).toHaveBeenCalledWith('nuevo@ejemplo.com');
  });

  it('mantiene el modo controlado cuando recibe value', () => {
    render(
      <CampoTexto etiqueta="Nombre" value="Nicolás" onChangeText={jest.fn()} />,
    );

    const campo = screen.getByLabelText('Nombre');
    expect(campo.props.value).toBe('Nicolás');
    expect(campo.props.defaultValue).toBeUndefined();
  });

  it('prioriza value y evita enviar defaultValue al mismo tiempo', () => {
    render(
      <CampoTexto
        etiqueta="Nombre"
        value="Nico"
        defaultValue="Valor inicial"
        onChangeText={jest.fn()}
      />,
    );

    const campo = screen.getByLabelText('Nombre');
    expect(campo.props.value).toBe('Nico');
    expect(campo.props.defaultValue).toBeUndefined();
  });

  it('expone el error en la ayuda accesible y como alerta', () => {
    render(
      <CampoTexto etiqueta="Correo" value="" error="Ingresá un correo válido." />,
    );

    const campo = screen.getByLabelText('Correo');
    expect(campo.props.accessibilityHint).toContain('Ingresá un correo válido.');
    expect(screen.getByRole('alert').props.children).toBe('Ingresá un correo válido.');
  });

  it('mantiene un aspecto neutro cuando el valor es válido', () => {
    render(<CampoTexto etiqueta="Nombre" value="Nico" valido />);

    const campo = screen.getByLabelText('Nombre');
    const estilos = campo.parent?.props.style as Array<Record<string, unknown>>;
    expect(estilos[1].backgroundColor).toBe('#FFFFFF');
    expect(estilos[1].borderColor).toBe('#E2E8F0');
  });
  it('aplica maxLength contando caracteres Unicode y conservando emojis completos', () => {
    const onChangeText = jest.fn();
    render(
      <CampoTexto
        etiqueta="Nombre"
        value=""
        maxLength={3}
        onChangeText={onChangeText}
      />,
    );

    fireEvent.changeText(screen.getByLabelText('Nombre'), 'A🚗BC');
    expect(onChangeText).toHaveBeenCalledWith('A🚗B');
  });

});
