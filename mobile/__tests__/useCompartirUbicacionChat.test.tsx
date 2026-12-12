// Archivo: mobile/__tests__/useCompartirUbicacionChat.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { useCompartirUbicacionChat } from '../src/presentation/hooks/useCompartirUbicacionChat';
import type { MensajeChatDto } from '../src/presentation/hooks/useColaMensajesOffline';
import type { SesionUbicacionChatDto } from '../src/data/datasources/ViajesApi';

const sesion = {
  id: 'sesion-1',
  startedAt: '2026-11-01T12:00:00Z',
  expiresAt: '2026-11-01T13:00:00Z',
} as SesionUbicacionChatDto;

function preparar(overrides: Partial<Parameters<typeof useCompartirUbicacionChat>[0]> = {}) {
  const opciones = {
    conversacionId: 'chat-1',
    tipoConversacion: 'viaje' as const,
    usuarioId: 'usuario-1',
    usuarioNombre: 'Ana',
    apiBaseUrl: 'https://api.example',
    enviarUbicacionFijaApi: jest.fn().mockResolvedValue({
      id: 'mensaje-1', address: 'Terminal', createdAt: '2026-11-01T12:00:00Z', lat: -32.4, lng: -63.2,
    }),
    iniciarSesionUbicacionApi: jest.fn().mockResolvedValue(sesion),
    iniciarSeguimiento: jest.fn().mockResolvedValue('activo'),
    abrirAjustes: jest.fn().mockResolvedValue(undefined),
    fijarUltimoMensaje: jest.fn(),
    cargarConversaciones: jest.fn().mockResolvedValue(undefined),
    alertar: jest.fn(),
    ...overrides,
  };
  const hook = renderHook(() => {
    const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
    return {
      ...useCompartirUbicacionChat({ ...opciones, setMensajes }),
      mensajes,
    };
  });
  return { ...hook, opciones };
}

describe('useCompartirUbicacionChat', () => {
  it('publica ubicación fija y agrega el mensaje al chat', async () => {
    const { result, opciones } = preparar();

    await act(async () => result.current.enviarUbicacion({
      lat: -32.4, lng: -63.2, address: 'Terminal',
    }));

    expect(opciones.enviarUbicacionFijaApi).toHaveBeenCalledWith('chat-1', 'viaje', {
      lat: -32.4, lng: -63.2, address: 'Terminal',
    });
    expect(result.current.mensajes[0]).toMatchObject({
      id: 'mensaje-1', tipo: 'location', contenido: 'Terminal',
    });
  });

  it('inicia una sesión y avisa cuando Expo Go no permite segundo plano', async () => {
    const { result, opciones } = preparar({ iniciarSeguimiento: jest.fn().mockResolvedValue('expo-go') });

    await act(async () => result.current.iniciarUbicacionTiempoReal('15m', { lat: -32.4, lng: -63.2 }));

    expect(opciones.iniciarSesionUbicacionApi).toHaveBeenCalledWith('chat-1', 'viaje', {
      duracion: '15m', lat: -32.4, lng: -63.2,
    });
    expect(opciones.alertar).toHaveBeenCalledWith(
      'Ubicación en tiempo real activa',
      expect.stringContaining('Expo Go'),
    );
    expect(result.current.mensajes[0]).toMatchObject({ id: 'live-sesion-1', tipo: 'live_location' });
  });

  it('rechaza ubicación en tiempo real en chats privados de amigos', async () => {
    const { result, opciones } = preparar({ tipoConversacion: 'amigo' });

    await expect(result.current.iniciarUbicacionTiempoReal('1h', { lat: -32.4, lng: -63.2 }))
      .rejects.toThrow('La ubicación en tiempo real requiere una conversación de viaje con reserva confirmada.');
    expect(opciones.iniciarSesionUbicacionApi).not.toHaveBeenCalled();
  });
});
