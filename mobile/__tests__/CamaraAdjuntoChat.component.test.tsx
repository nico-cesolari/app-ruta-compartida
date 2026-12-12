// Archivo: mobile/__tests__/CamaraAdjuntoChat.component.test.tsx
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { CamaraAdjuntoChat } from '../src/presentation/components/adjuntos/CamaraAdjuntoChat';

const mockTakePictureAsync = jest.fn();

jest.mock('expo-camera', () => {
  const ReactNative = require('react-native');
  const React = require('react');

  return {
    CameraView: React.forwardRef((
      props: { onCameraReady?: () => void },
      ref: React.Ref<{ takePictureAsync: typeof mockTakePictureAsync }>,
    ) => {
      React.useImperativeHandle(ref, () => ({
        takePictureAsync: mockTakePictureAsync,
      }));
      React.useEffect(() => {
        props.onCameraReady?.();
      }, [props.onCameraReady]);
      return React.createElement(ReactNative.View, { testID: 'camera-preview' });
    }),
    useCameraPermissions: () => [
      { granted: true, canAskAgain: true },
      jest.fn(),
    ],
  };
});

jest.mock('../src/presentation/context/IdiomaContext', () => ({
  useIdioma: () => ({
    t: (key: string) => ({
      'chat.cameraTitle': 'Take a photo',
      'chat.cameraTakePhoto': 'Take photo',
      'chat.cameraRetake': 'Retake',
      'chat.cameraUsePhoto': 'Use photo',
      'chat.cameraClose': 'Close camera',
      'chat.cameraPermissionTitle': 'Camera access',
      'chat.cameraPermissionDescription': 'Allow camera access to attach a photo.',
      'chat.cameraPermissionAllow': 'Allow camera',
      'chat.cameraPermissionSettings': 'Open settings',
      'chat.cameraCaptureError': 'Could not take photo.',
      'chat.cameraUnavailable': 'Camera unavailable.',
    }[key] ?? key),
  }),
}));

describe('CamaraAdjuntoChat', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTakePictureAsync.mockResolvedValue({
      uri: 'file:///foto.jpg',
      width: 1200,
      height: 900,
    });
  });

  it('muestra los controles en el idioma activo y confirma la foto capturada', async () => {
    const onConfirmar = jest.fn();
    const onCancelar = jest.fn();
    render(
      <CamaraAdjuntoChat
        visible
        onCancelar={onCancelar}
        onConfirmar={onConfirmar}
      />,
    );

    expect(screen.getByText('Take a photo')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
    });

    expect(screen.getByText('Retake')).toBeTruthy();
    const usarFoto = screen.getByText('Use photo');
    expect(usarFoto).toBeTruthy();

    fireEvent.press(usarFoto);

    expect(onConfirmar).toHaveBeenCalledWith({
      uri: 'file:///foto.jpg',
      width: 1200,
      height: 900,
    });
    expect(onCancelar).not.toHaveBeenCalled();
  });

  it('vuelve a la cámara en vivo al elegir Retake', async () => {
    const onConfirmar = jest.fn();
    const onCancelar = jest.fn();
    render(
      <CamaraAdjuntoChat
        visible
        onCancelar={onCancelar}
        onConfirmar={onConfirmar}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Take photo' })).toBeTruthy();
    });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
    });

    fireEvent.press(screen.getByText('Retake'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Take photo' })).toBeTruthy();
    });
    expect(screen.queryByText('Use photo')).toBeNull();
    expect(onConfirmar).not.toHaveBeenCalled();
  });

  it('limpia la captura al cerrar y volver a abrir la cámara', async () => {
    const onConfirmar = jest.fn();
    const onCancelar = jest.fn();
    const vista = render(
      <CamaraAdjuntoChat
        visible
        onCancelar={onCancelar}
        onConfirmar={onConfirmar}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Take photo' })).toBeTruthy();
    });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
    });
    fireEvent.press(screen.getByText('Use photo'));
    expect(onConfirmar).toHaveBeenCalledTimes(1);

    vista.rerender(
      <CamaraAdjuntoChat
        visible={false}
        onCancelar={onCancelar}
        onConfirmar={onConfirmar}
      />,
    );
    vista.rerender(
      <CamaraAdjuntoChat
        visible
        onCancelar={onCancelar}
        onConfirmar={onConfirmar}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Take photo' })).toBeTruthy();
    });
    expect(screen.queryByText('Use photo')).toBeNull();
  });

  it('permite cerrar la cámara sin adjuntar una foto', () => {
    const onConfirmar = jest.fn();
    const onCancelar = jest.fn();
    render(
      <CamaraAdjuntoChat
        visible
        onCancelar={onCancelar}
        onConfirmar={onConfirmar}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Close camera' }));

    expect(onCancelar).toHaveBeenCalledTimes(1);
    expect(onConfirmar).not.toHaveBeenCalled();
  });
});
