// Archivo: mobile/__tests__/useEnvioAdjuntosChat.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { useEnvioAdjuntosChat } from '../src/presentation/hooks/useEnvioAdjuntosChat';
import type { ArchivoAdjuntoLocal } from '../src/data/datasources/ViajesApi';
import type { MensajeChatDto } from '../src/presentation/hooks/useColaMensajesOffline';

const archivo: ArchivoAdjuntoLocal = {
  id: 'adjunto-1', uri: 'file:///foto.jpg', name: 'foto.jpg', size: 1200,
  mimeType: 'image/jpeg', tipo: 'image',
};

function preparar(enviarAdjuntosApi = jest.fn().mockResolvedValue([
  { id: 'mensaje-servidor', conversacion_id: 'chat-1', contenido: 'Foto', tipo: 'image' } as MensajeChatDto,
])) {
  const opciones = {
    conversacionId: 'chat-1',
    tipoConversacion: 'viaje' as const,
    usuarioId: 'usuario-1',
    usuarioNombre: 'Ana',
    enviarAdjuntosApi,
    cargarConversaciones: jest.fn().mockResolvedValue(undefined),
    fijarUltimoMensaje: jest.fn(),
    alertar: jest.fn(),
  };
  const hook = renderHook(() => {
    const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
    return {
      ...useEnvioAdjuntosChat({ ...opciones, mensajes, setMensajes }),
      mensajes,
    };
  });
  return { ...hook, opciones };
}

describe('useEnvioAdjuntosChat', () => {
  it('crea mensaje optimista y reemplaza el grupo al completar la carga', async () => {
    const { result, opciones } = preparar();

    await act(async () => result.current.enviarAdjuntos([archivo], 'Mi foto'));

    expect(opciones.enviarAdjuntosApi).toHaveBeenCalledWith(
      'chat-1', [archivo], 'Mi foto', 'viaje', expect.any(Function), expect.any(AbortSignal),
    );
    expect(result.current.mensajes).toHaveLength(1);
    expect(result.current.mensajes[0].id).toBe('mensaje-servidor');
    expect(opciones.cargarConversaciones).toHaveBeenCalledTimes(1);
  });

  it('no muestra fallo de envío si solo falla la recarga posterior', async () => {
    const { result, opciones } = preparar();
    opciones.cargarConversaciones.mockRejectedValueOnce(new Error('No se pudo refrescar'));

    await act(async () => result.current.enviarAdjuntos([archivo], 'Mi foto'));

    expect(result.current.mensajes).toHaveLength(1);
    expect(result.current.mensajes[0].id).toBe('mensaje-servidor');
    expect(opciones.alertar).not.toHaveBeenCalled();
  });

  it('evita iniciar dos reintentos del mismo grupo de adjuntos', async () => {
    let resolver!: (mensajes: MensajeChatDto[]) => void;
    const respuesta = new Promise<MensajeChatDto[]>(resolve => { resolver = resolve; });
    const enviarAdjuntosApi = jest.fn(() => respuesta);
    const { result, opciones } = preparar(enviarAdjuntosApi);
    const mensaje = {
      id: 'local-adjunto-123',
      conversacion_id: 'chat-1',
      contenido: 'Foto',
      tipo: 'image',
      pie_foto: 'Mi foto',
      adjuntosLocales: [archivo],
    } as MensajeChatDto;

    act(() => {
      result.current.reintentarAdjunto(mensaje);
      result.current.reintentarAdjunto(mensaje);
    });

    expect(opciones.enviarAdjuntosApi).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolver([{
        id: 'mensaje-servidor',
        conversacion_id: 'chat-1',
        contenido: 'Foto',
        tipo: 'image',
      } as MensajeChatDto]);
      await respuesta;
    });

    await waitFor(() => expect(result.current.mensajes[0].id).toBe('mensaje-servidor'));
  });

  it('aborta la carga y quita los mensajes locales al cancelar', async () => {
    let signal: AbortSignal | undefined;
    const enviarAdjuntosApi = jest.fn((
      _id: string,
      _archivos: ArchivoAdjuntoLocal[],
      _pie: string,
      _tipo: 'viaje' | 'amigo',
      _progreso: (cargados: number, total?: number) => void,
      abortSignal: AbortSignal,
    ) => {
      signal = abortSignal;
      return new Promise((_resolve, reject) => {
        abortSignal.addEventListener('abort', () => reject(new Error('aborted')));
      });
    });
    const { result } = preparar(enviarAdjuntosApi);

    act(() => { void result.current.enviarAdjuntos([archivo], ''); });
    await waitFor(() => expect(result.current.mensajes).toHaveLength(1));
    const id = result.current.mensajes[0].id;

    act(() => result.current.cancelarAdjunto(id));

    expect(signal?.aborted).toBe(true);
    expect(result.current.mensajes).toHaveLength(0);
  });

  it('no borra el reintento nuevo cuando llega tarde la cancelación anterior', async () => {
    let resolverPrimero!: (mensajes: MensajeChatDto[]) => void;
    let resolverSegundo!: (mensajes: MensajeChatDto[]) => void;
    let signalPrimero: AbortSignal | undefined;
    const primerEnvio = new Promise<MensajeChatDto[]>(resolve => { resolverPrimero = resolve; });
    const segundoEnvio = new Promise<MensajeChatDto[]>(resolve => { resolverSegundo = resolve; });
    const enviarAdjuntosApi = jest.fn((
      _id: string,
      _archivos: ArchivoAdjuntoLocal[],
      _pie: string,
      _tipo: 'viaje' | 'amigo',
      _progreso: (cargados: number, total?: number) => void,
      signal: AbortSignal,
    ) => {
      if (enviarAdjuntosApi.mock.calls.length === 1) {
        signalPrimero = signal;
        return primerEnvio;
      }
      return segundoEnvio;
    });
    const { result } = preparar(enviarAdjuntosApi);

    act(() => { void result.current.enviarAdjuntos([archivo], 'Mi foto'); });
    await waitFor(() => expect(result.current.mensajes).toHaveLength(1));
    const mensajeOriginal = result.current.mensajes[0];

    act(() => {
      result.current.cancelarAdjunto(mensajeOriginal.id);
      result.current.reintentarAdjunto(mensajeOriginal);
    });

    expect(signalPrimero?.aborted).toBe(true);
    expect(enviarAdjuntosApi).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolverPrimero([{
        id: 'mensaje-servidor-cancelado',
        conversacion_id: 'chat-1',
        contenido: 'Respuesta tardía',
        tipo: 'image',
      } as MensajeChatDto]);
      await primerEnvio;
    });

    expect(result.current.mensajes).toHaveLength(1);
    expect(result.current.mensajes[0].id).toBe(mensajeOriginal.id);

    await act(async () => {
      resolverSegundo([{
        id: 'mensaje-servidor-reintentado',
        conversacion_id: 'chat-1',
        contenido: 'Foto',
        tipo: 'image',
      } as MensajeChatDto]);
      await segundoEnvio;
    });

    expect(result.current.mensajes).toHaveLength(1);
    expect(result.current.mensajes[0].id).toBe('mensaje-servidor-reintentado');
  });

  it('reintenta usando los adjuntos locales y el identificador del grupo', () => {
    const { result, opciones } = preparar();

    act(() => result.current.reintentarAdjunto({
      id: 'local-adjunto-123',
      conversacion_id: 'chat-1',
      contenido: 'Foto',
      tipo: 'image',
      adjuntosLocales: [archivo],
      pie_foto: 'Mi foto',
    } as MensajeChatDto));

    expect(opciones.enviarAdjuntosApi).toHaveBeenCalledWith(
      'chat-1', [archivo], 'Mi foto', 'viaje', expect.any(Function), expect.any(AbortSignal),
    );
  });

  it('cancela y descarta la respuesta al cambiar de conversación', async () => {
    let resolver!: (mensajes: MensajeChatDto[]) => void;
    let signal: AbortSignal | undefined;
    const respuesta = new Promise<MensajeChatDto[]>(resolve => { resolver = resolve; });
    const enviarAdjuntosApi = jest.fn((
      _id: string,
      _archivos: ArchivoAdjuntoLocal[],
      _pie: string,
      _tipo: 'viaje' | 'amigo',
      _progreso: (cargados: number, total?: number) => void,
      abortSignal: AbortSignal,
    ) => {
      signal = abortSignal;
      return respuesta;
    });
    const opciones = {
      tipoConversacion: 'viaje' as const,
      usuarioNombre: 'Ana',
      enviarAdjuntosApi,
      cargarConversaciones: jest.fn().mockResolvedValue(undefined),
      fijarUltimoMensaje: jest.fn(),
      alertar: jest.fn(),
    };
    const { result, rerender } = renderHook(
      ({ conversacionId, usuarioId }: { conversacionId: string; usuarioId: string }) => {
        const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
        return {
          ...useEnvioAdjuntosChat({
            ...opciones,
            conversacionId,
            usuarioId,
            mensajes,
            setMensajes,
          }),
          mensajes,
        };
      },
      { initialProps: { conversacionId: 'chat-1', usuarioId: 'usuario-1' } },
    );

    act(() => { void result.current.enviarAdjuntos([archivo], 'Mi foto'); });
    await waitFor(() => expect(result.current.mensajes).toHaveLength(1));

    rerender({ conversacionId: 'chat-2', usuarioId: 'usuario-1' });

    expect(signal?.aborted).toBe(true);

    await act(async () => {
      resolver([{
        id: 'mensaje-servidor-antiguo',
        conversacion_id: 'chat-1',
        contenido: 'Foto',
        tipo: 'image',
      } as MensajeChatDto]);
      await respuesta;
    });

    expect(result.current.mensajes).toHaveLength(1);
    expect(result.current.mensajes[0].id).not.toBe('mensaje-servidor-antiguo');
    expect(opciones.cargarConversaciones).not.toHaveBeenCalled();
  });

});
