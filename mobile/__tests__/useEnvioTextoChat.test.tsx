// Archivo: mobile/__tests__/useEnvioTextoChat.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { useEnvioTextoChat } from '../src/presentation/hooks/useEnvioTextoChat';
import type { MensajeChatDto, MensajeTextoPendiente } from '../src/presentation/hooks/useColaMensajesOffline';

function preparar(conectado: boolean) {
  const colaMensajesOfflineRef = { current: [] as MensajeTextoPendiente[] };
  const opciones = {
    conversacionId: 'chat-1',
    tipoConversacion: 'viaje' as const,
    usuarioId: 'usuario-1',
    usuarioNombre: 'Ana',
    colaMensajesOfflineRef,
    persistirColaMensajesOffline: jest.fn().mockResolvedValue(undefined),
    cargarConversaciones: jest.fn().mockResolvedValue(undefined),
    comprobarConexion: jest.fn().mockResolvedValue(conectado),
    enviarMensaje: jest.fn().mockResolvedValue({
      id: 'mensaje-servidor', conversacion_id: 'chat-1', client_id: 'client-id',
      tipo: 'text', contenido: 'Hola', creado: new Date().toISOString(),
    } as MensajeChatDto),
    enviarIndicadorEscritura: jest.fn(),
    fijarUltimoMensaje: jest.fn(),
  };
  const hook = renderHook(() => {
    const [texto, setTexto] = useState('  Hola  ');
    const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
    const [error, setError] = useState<string | null>(null);
    return {
      ...useEnvioTextoChat({ ...opciones, texto, setTexto, setMensajes, setError }),
      texto, mensajes, error,
    };
  });
  return { ...hook, opciones, colaMensajesOfflineRef };
}

describe('useEnvioTextoChat', () => {
  it('guarda localmente cuando no hay conexión y marca el mensaje para reintentar', async () => {
    const { result, opciones, colaMensajesOfflineRef } = preparar(false);

    await act(async () => result.current.enviar());

    expect(colaMensajesOfflineRef.current).toHaveLength(1);
    expect(opciones.persistirColaMensajesOffline).toHaveBeenCalledTimes(1);
    expect(result.current.mensajes[0]).toMatchObject({ contenido: 'Hola', estado_envio: 'failed' });
    expect(opciones.enviarMensaje).not.toHaveBeenCalled();
    expect(result.current.texto).toBe('');
  });

  it('permite enviar en el chat nuevo y descarta la respuesta tardía del anterior', async () => {
    let resolverChatA!: (mensaje: MensajeChatDto) => void;
    let resolverChatB!: (mensaje: MensajeChatDto) => void;
    const respuestaChatA = new Promise<MensajeChatDto>(resolve => { resolverChatA = resolve; });
    const respuestaChatB = new Promise<MensajeChatDto>(resolve => { resolverChatB = resolve; });
    const enviarMensaje = jest.fn((id: string) => (
      id === 'chat-1' ? respuestaChatA : respuestaChatB
    ));
    const colaMensajesOfflineRef = { current: [] as MensajeTextoPendiente[] };
    const opcionesBase = {
      tipoConversacion: 'viaje' as const,
      usuarioId: 'usuario-1',
      usuarioNombre: 'Ana',
      colaMensajesOfflineRef,
      persistirColaMensajesOffline: jest.fn().mockResolvedValue(undefined),
      cargarConversaciones: jest.fn().mockResolvedValue(undefined),
      comprobarConexion: jest.fn().mockResolvedValue(true),
      enviarMensaje,
      enviarIndicadorEscritura: jest.fn(),
      fijarUltimoMensaje: jest.fn(),
    };

    const { result, rerender } = renderHook(
      ({ conversacionId }: { conversacionId: string }) => {
        const [texto, setTexto] = useState('Hola A');
        const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
        const [error, setError] = useState<string | null>(null);
        return {
          ...useEnvioTextoChat({
            ...opcionesBase,
            conversacionId,
            texto,
            setTexto,
            setMensajes,
            setError,
          }),
          texto,
          mensajes,
          setTexto,
          setMensajes,
          error,
        };
      },
      { initialProps: { conversacionId: 'chat-1' } },
    );

    let envioA!: Promise<void>;
    act(() => { envioA = result.current.enviar(); });
    await waitFor(() => expect(enviarMensaje).toHaveBeenCalledWith(
      'chat-1',
      'viaje',
      'Hola A',
      expect.any(String),
    ));
    expect(result.current.enviando).toBe(true);

    act(() => result.current.setMensajes([]));
    rerender({ conversacionId: 'chat-2' });
    act(() => result.current.setTexto('Hola B'));

    expect(result.current.enviando).toBe(false);

    let envioB!: Promise<void>;
    act(() => { envioB = result.current.enviar(); });
    await waitFor(() => expect(enviarMensaje).toHaveBeenCalledWith(
      'chat-2',
      'viaje',
      'Hola B',
      expect.any(String),
    ));
    expect(result.current.enviando).toBe(true);

    await act(async () => {
      resolverChatA({
        id: 'mensaje-chat-a',
        conversacion_id: 'chat-1',
        client_id: 'client-a',
        tipo: 'text',
        contenido: 'Hola A',
        creado: '2026-11-01T12:00:00.000Z',
      } as MensajeChatDto);
      await envioA;
    });

    // La respuesta tardía de A no debe quitar el mensaje optimista de B.
    expect(result.current.mensajes).toEqual([
      expect.objectContaining({
        conversacion_id: 'chat-2',
        contenido: 'Hola B',
        estado_envio: 'sending',
      }),
    ]);
    expect(result.current.mensajes).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ conversacion_id: 'chat-1', contenido: 'Hola A' }),
    ]));
    expect(result.current.enviando).toBe(true);

    await act(async () => {
      resolverChatB({
        id: 'mensaje-chat-b',
        conversacion_id: 'chat-2',
        client_id: 'client-b',
        tipo: 'text',
        contenido: 'Hola B',
        creado: '2026-11-01T12:01:00.000Z',
      } as MensajeChatDto);
      await envioB;
    });

    expect(result.current.mensajes).toEqual([
      expect.objectContaining({
        id: 'mensaje-chat-b',
        conversacion_id: 'chat-2',
        contenido: 'Hola B',
      }),
    ]);
    expect(result.current.enviando).toBe(false);
  });

  it('descarta la respuesta de texto de una sesión anterior', async () => {
    let resolverAnterior!: (mensaje: MensajeChatDto) => void;
    let resolverActual!: (mensaje: MensajeChatDto) => void;
    const respuestaAnterior = new Promise<MensajeChatDto>(resolve => { resolverAnterior = resolve; });
    const respuestaActual = new Promise<MensajeChatDto>(resolve => { resolverActual = resolve; });
    const enviarMensaje = jest.fn((_id: string, _tipo: 'viaje' | 'amigo', contenido: string) => (
      contenido === 'Hola A' ? respuestaAnterior : respuestaActual
    ));
    const colaMensajesOfflineRef = { current: [] as MensajeTextoPendiente[] };
    const opcionesBase = {
      conversacionId: 'chat-1',
      tipoConversacion: 'viaje' as const,
      usuarioNombre: 'Ana',
      colaMensajesOfflineRef,
      persistirColaMensajesOffline: jest.fn().mockResolvedValue(undefined),
      cargarConversaciones: jest.fn().mockResolvedValue(undefined),
      comprobarConexion: jest.fn().mockResolvedValue(true),
      enviarMensaje,
      enviarIndicadorEscritura: jest.fn(),
      fijarUltimoMensaje: jest.fn(),
    };

    const { result, rerender } = renderHook(
      ({ usuarioId }: { usuarioId: string }) => {
        const [texto, setTexto] = useState('Hola A');
        const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
        const [error, setError] = useState<string | null>(null);
        return {
          ...useEnvioTextoChat({
            ...opcionesBase,
            usuarioId,
            texto,
            setTexto,
            setMensajes,
            setError,
          }),
          mensajes,
          setMensajes,
          setTexto,
          error,
        };
      },
      { initialProps: { usuarioId: 'usuario-A' } },
    );

    let envioAnterior!: Promise<void>;
    act(() => { envioAnterior = result.current.enviar(); });
    await waitFor(() => expect(enviarMensaje).toHaveBeenCalledWith(
      'chat-1',
      'viaje',
      'Hola A',
      expect.any(String),
    ));

    act(() => result.current.setMensajes([]));
    rerender({ usuarioId: 'usuario-B' });
    act(() => result.current.setTexto('Hola B'));

    let envioActual!: Promise<void>;
    act(() => { envioActual = result.current.enviar(); });
    await waitFor(() => expect(enviarMensaje).toHaveBeenCalledWith(
      'chat-1',
      'viaje',
      'Hola B',
      expect.any(String),
    ));

    await act(async () => {
      resolverAnterior({
        id: 'mensaje-sesion-A',
        conversacion_id: 'chat-1',
        tipo: 'text',
        contenido: 'Hola A',
        creado: '2026-11-01T12:00:00.000Z',
      } as MensajeChatDto);
      await envioAnterior;
    });

    // La respuesta de la sesión A no debe borrar ni reemplazar el envío optimista de B.
    expect(result.current.mensajes).toEqual([
      expect.objectContaining({
        conversacion_id: 'chat-1',
        autor_id: 'usuario-B',
        contenido: 'Hola B',
        estado_envio: 'sending',
      }),
    ]);
    expect(result.current.mensajes).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ autor_id: 'usuario-A', contenido: 'Hola A' }),
    ]));
    expect(result.current.enviando).toBe(true);

    await act(async () => {
      resolverActual({
        id: 'mensaje-sesion-B',
        conversacion_id: 'chat-1',
        tipo: 'text',
        contenido: 'Hola B',
        creado: '2026-11-01T12:01:00.000Z',
      } as MensajeChatDto);
      await envioActual;
    });

    expect(result.current.mensajes).toEqual([
      expect.objectContaining({ id: 'mensaje-sesion-B', contenido: 'Hola B' }),
    ]);
    expect(result.current.enviando).toBe(false);
  });

  it('no envía dos mensajes por dos pulsaciones en el mismo ciclo', async () => {
    const { result, opciones } = preparar(true);

    await act(async () => {
      const primerEnvio = result.current.enviar();
      const segundoEnvio = result.current.enviar();
      await Promise.all([primerEnvio, segundoEnvio]);
    });

    expect(opciones.enviarMensaje).toHaveBeenCalledTimes(1);
    expect(result.current.mensajes).toHaveLength(1);
    expect(result.current.enviando).toBe(false);
  });

  it('no deja escapar el error si falla el guardado offline', async () => {
    const { result, opciones, colaMensajesOfflineRef } = preparar(false);
    opciones.persistirColaMensajesOffline.mockRejectedValueOnce(new Error('Disco no disponible'));

    await act(async () => result.current.enviar());

    expect(colaMensajesOfflineRef.current).toHaveLength(1);
    expect(result.current.mensajes[0]).toMatchObject({
      contenido: 'Hola',
      estado_envio: 'failed',
    });
    expect(result.current.error).toMatch(/guardar el mensaje/i);
    expect(result.current.enviando).toBe(false);
  });

  it('no convierte en error de envío una recarga fallida después de confirmar el mensaje', async () => {
    const { result, opciones } = preparar(true);
    opciones.cargarConversaciones.mockRejectedValueOnce(new Error('No se pudo refrescar'));

    await act(async () => result.current.enviar());

    expect(result.current.mensajes[0]).toMatchObject({
      id: 'mensaje-servidor',
      contenido: 'Hola',
    });
    expect(result.current.error).toBeNull();
    expect(result.current.enviando).toBe(false);
  });

  it('envía conectado y reemplaza el mensaje optimista por la respuesta del servidor', async () => {
    const { result, opciones } = preparar(true);

    await act(async () => result.current.enviar());

    expect(opciones.enviarMensaje).toHaveBeenCalledWith('chat-1', 'viaje', 'Hola', expect.any(String));
    expect(result.current.mensajes[0]).toMatchObject({ id: 'mensaje-servidor', contenido: 'Hola' });
    expect(opciones.cargarConversaciones).toHaveBeenCalledWith(true);
    expect(result.current.enviando).toBe(false);
  });

  it('bloquea reintentos simultáneos del mismo mensaje y muestra actividad', async () => {
    const { result, opciones, colaMensajesOfflineRef } = preparar(true);
    const pendiente: MensajeTextoPendiente = {
      idLocal: 'local-text-client-id', conversacionId: 'chat-1', tipo: 'viaje',
      contenido: 'Hola', clientId: 'client-id', creado: new Date().toISOString(),
      autorId: 'usuario-1', autorNombre: 'Ana',
    };
    colaMensajesOfflineRef.current = [pendiente];
    const mensaje = {
      id: pendiente.idLocal, conversacion_id: 'chat-1', client_id: 'client-id',
      tipo: 'text', contenido: 'Hola', creado: pendiente.creado,
      autor_id: 'usuario-1', autor_nombre: 'Ana',
    } as MensajeChatDto;

    await act(async () => {
      const primero = result.current.reintentarMensajeTexto(mensaje);
      const segundo = result.current.reintentarMensajeTexto(mensaje);
      await Promise.all([primero, segundo]);
    });

    expect(opciones.enviarMensaje).toHaveBeenCalledTimes(1);
    expect(result.current.enviando).toBe(false);
  });

  it('conserva el clientId si el servidor confirmó el reintento pero falla la persistencia', async () => {
    const { result, opciones, colaMensajesOfflineRef } = preparar(true);
    const pendiente: MensajeTextoPendiente = {
      idLocal: 'local-text-client-id', conversacionId: 'chat-1', tipo: 'viaje',
      contenido: 'Hola', clientId: 'client-id', creado: new Date().toISOString(),
      autorId: 'usuario-1', autorNombre: 'Ana',
    };
    colaMensajesOfflineRef.current = [pendiente];
    const mensaje = {
      id: pendiente.idLocal, conversacion_id: 'chat-1', client_id: 'client-id',
      tipo: 'text', contenido: 'Hola', creado: pendiente.creado,
      autor_id: 'usuario-1', autor_nombre: 'Ana',
    } as MensajeChatDto;
    opciones.persistirColaMensajesOffline.mockRejectedValueOnce(new Error('Disco no disponible'));

    await act(async () => result.current.reintentarMensajeTexto(mensaje));

    expect(colaMensajesOfflineRef.current).toEqual([pendiente]);
    expect(result.current.mensajes[0]).toMatchObject({
      id: 'mensaje-servidor',
      contenido: 'Hola',
    });
    expect(result.current.error).toMatch(/actualizar la cola local/i);
  });

  it('permite reintentar un mensaje persistido sin duplicar la cola', async () => {
    const { result, opciones, colaMensajesOfflineRef } = preparar(true);
    const pendiente: MensajeTextoPendiente = {
      idLocal: 'local-text-client-id', conversacionId: 'chat-1', tipo: 'viaje',
      contenido: 'Hola', clientId: 'client-id', creado: new Date().toISOString(),
      autorId: 'usuario-1', autorNombre: 'Ana',
    };
    colaMensajesOfflineRef.current = [pendiente];
    const mensaje = {
      id: pendiente.idLocal, conversacion_id: 'chat-1', client_id: 'client-id',
      tipo: 'text', contenido: 'Hola', creado: pendiente.creado,
      autor_id: 'usuario-1', autor_nombre: 'Ana',
    } as MensajeChatDto;

    await act(async () => result.current.reintentarMensajeTexto(mensaje));

    expect(colaMensajesOfflineRef.current).toHaveLength(0);
    expect(opciones.enviarMensaje).toHaveBeenCalledWith('chat-1', 'viaje', 'Hola', 'client-id');
    expect(opciones.persistirColaMensajesOffline).toHaveBeenCalledTimes(1);
  });

  it('no reintenta mensajes que pertenecen a otra conversación', async () => {
    const { result, opciones } = preparar(true);
    const mensajeDeOtraConversacion = {
      id: 'local-text-stale',
      conversacion_id: 'chat-2',
      client_id: 'client-stale',
      tipo: 'text',
      contenido: 'Mensaje anterior',
      creado: new Date().toISOString(),
      autor_id: 'usuario-1',
      autor_nombre: 'Ana',
    } as MensajeChatDto;

    await act(async () => result.current.reintentarMensajeTexto(mensajeDeOtraConversacion));

    expect(opciones.enviarMensaje).not.toHaveBeenCalled();
    expect(result.current.mensajes).toHaveLength(0);
  });

  it('no permite reenviar un mensaje escrito por otra cuenta', async () => {
    const { result, opciones } = preparar(true);
    const mensajeDeOtroUsuario = {
      id: 'local-text-foreign',
      conversacion_id: 'chat-1',
      client_id: 'client-foreign',
      tipo: 'text',
      contenido: 'Mensaje ajeno',
      creado: new Date().toISOString(),
      autor_id: 'usuario-2',
      autor_nombre: 'Otra persona',
    } as MensajeChatDto;

    await act(async () => result.current.reintentarMensajeTexto(mensajeDeOtroUsuario));

    expect(opciones.enviarMensaje).not.toHaveBeenCalled();
    expect(result.current.mensajes).toHaveLength(0);
  });

});
