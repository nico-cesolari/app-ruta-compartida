// Archivo: mobile/__tests__/ChatCompacto.component.test.tsx
import React from 'react';
import { Animated } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { CabeceraConversacionChat } from '../src/presentation/components/chat/CabeceraConversacionChat';
import { CompositorMensajeChat } from '../src/presentation/components/chat/CompositorMensajeChat';

jest.mock('../src/presentation/components/MenuAdjuntosChat', () => {
  const ReactRuntime = jest.requireActual('react');
  return {
    MenuAdjuntosChat: class MenuAdjuntosChatMock extends ReactRuntime.Component {
      abrirCamara = jest.fn();

      render() {
        return null;
      }
    },
  };
});

jest.mock('../src/presentation/components/GrabadorAudioChat', () => ({
  GrabadorAudioChat: () => null,
}));

describe('presentación compacta del chat', () => {
  it('conserva identidad, estado de conexión y acciones en la cabecera plana', () => {
    const onVolver = jest.fn();
    const onGestionarPrivacidad = jest.fn();
    const propiedades = {
      nombre: 'Florencia',
      tipoConversacion: 'amigo' as const,
      socketConectado: true,
      redDisponible: true,
      onVolver,
      onGestionarPrivacidad,
    };

    const vistaCompleta = render(<CabeceraConversacionChat {...propiedades} />);
    expect(vistaCompleta.getByText('En línea')).toBeTruthy();
    vistaCompleta.unmount();

    const vistaCompacta = render(
      <CabeceraConversacionChat {...propiedades} compactaPorTeclado />,
    );
    expect(vistaCompacta.getByText('Florencia')).toBeTruthy();
    expect(vistaCompacta.getByText('En línea')).toBeTruthy();

    fireEvent.press(vistaCompacta.getByLabelText('Volver a conversaciones'));
    fireEvent.press(vistaCompacta.getByLabelText('Privacidad y bloqueo del chat'));
    expect(onVolver).toHaveBeenCalledTimes(1);
    expect(onGestionarPrivacidad).toHaveBeenCalledTimes(1);
  });

  it('mantiene el compositor limpio y ofrece acceso directo a cámara y adjuntos', () => {
    const propiedadesBase = {
      conversacionId: 'chat-1',
      nombreDestinatario: 'Florencia',
      texto: '',
      progresoEnviar: new Animated.Value(0),
      tecladoVisible: false,
      inputEnfocado: false,
      enviando: false,
      cargando: false,
      grabandoAudio: false,
      bloqueado: false,
      contactoEscribiendo: false,
      nombreContacto: 'Florencia',
      permitirUbicacionTiempoReal: false,
      onCambiarTexto: jest.fn(),
      onInputFocus: jest.fn(),
      onInputBlur: jest.fn(),
      onEnviarTexto: jest.fn(),
      onEstadoGrabacion: jest.fn(),
      onEnviarAdjuntos: jest.fn(),
      onEnviarUbicacion: jest.fn(),
      onIniciarUbicacionTiempoReal: jest.fn(),
      onEnviarAudio: jest.fn(),
    };

    const vista = render(<CompositorMensajeChat {...propiedadesBase} />);
    expect(vista.queryByLabelText('Respuestas rápidas')).toBeNull();
    expect(vista.getByLabelText('Adjuntar foto o archivo')).toBeTruthy();
    expect(vista.getByLabelText('Abrir cámara para enviar una foto')).toBeTruthy();
    expect(vista.getByLabelText('Escribir un mensaje')).toBeTruthy();
  });
});
