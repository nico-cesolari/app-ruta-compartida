// Archivo: mobile/__tests__/AudioMensajeChat.component.test.tsx
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import * as ExpoAudio from 'expo-audio';
import { AudioMensajeChat } from '../src/presentation/components/AudioMensajeChat';

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioPlayer: jest.fn(),
  useAudioPlayerStatus: jest.fn(),
}));

const reproductor = {
  play: jest.fn(),
  pause: jest.fn(),
  seekTo: jest.fn(async () => undefined),
  replace: jest.fn(),
};

const estadoBase = {
  currentTime: 0,
  duration: 8,
  isLoaded: true,
  isBuffering: false,
  playing: false,
  error: null,
};

describe('AudioMensajeChat', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (ExpoAudio.useAudioPlayer as jest.Mock).mockReturnValue(reproductor);
    (ExpoAudio.useAudioPlayerStatus as jest.Mock).mockReturnValue(estadoBase);
  });

  it('descarga la nota antes de reproducirla y activa el modo de audio', async () => {
    const source = 'https://storage.example/chat/nota.m4a?token=firmado';
    const vista = render(
      <AudioMensajeChat source={source} propio={false} />,
    );

    expect(vista.queryByText('Mensaje de voz')).toBeNull();
    expect(vista.getByLabelText('Progreso de reproducción: 0 por ciento')).toBeTruthy();

    expect(ExpoAudio.useAudioPlayer).toHaveBeenCalledWith(source, {
      updateInterval: 150,
      downloadFirst: true,
    });

    fireEvent.press(vista.getByLabelText('Reproducir mensaje de voz'));

    await waitFor(() => {
      expect(ExpoAudio.setAudioModeAsync).toHaveBeenCalledWith({
        playsInSilentMode: true,
        allowsRecording: false,
      });
    });
    expect(reproductor.play).toHaveBeenCalledTimes(1);
  });

  it('muestra un error recuperable y vuelve a cargar la fuente al reintentar', async () => {
    const source = 'https://storage.example/chat/nota.m4a?token=vencido';
    (ExpoAudio.useAudioPlayerStatus as jest.Mock).mockReturnValue({
      ...estadoBase,
      isLoaded: false,
      error: 'Unable to load audio source',
    });

    const vista = render(
      <AudioMensajeChat source={source} propio />,
    );

    expect(vista.getByText('No se pudo cargar el audio')).toBeTruthy();
    fireEvent.press(vista.getByLabelText('Reintentar reproducción de nota de voz'));

    await waitFor(() => {
      expect(reproductor.replace).toHaveBeenCalledWith(source);
    });
    expect(reproductor.play).toHaveBeenCalledTimes(1);
  });
});
