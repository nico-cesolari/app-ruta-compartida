// Archivo: mobile/__tests__/useColaMensajesOffline.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import NetInfo from '@react-native-community/netinfo';
import { useState } from 'react';
import { useColaMensajesOffline } from '../src/presentation/hooks/useColaMensajesOffline';
import type {
  MensajeChatDto,
  MensajeTextoPendiente,
} from '../src/presentation/hooks/useColaMensajesOffline';

function promesaDiferida<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (motivo: unknown) => void;
  const promesa = new Promise<T>((resolve, reject) => {
    resolver = resolve;
    rechazar = reject;
  });
  return { promesa, resolver, rechazar };
}

describe('useColaMensajesOffline', () => {
  beforeEach(() => {
    const fetchRed = NetInfo.fetch as jest.MockedFunction<typeof NetInfo.fetch>;
    fetchRed.mockResolvedValue({
      isConnected: true,
      isInternetReachable: true,
    } as Awaited<ReturnType<typeof NetInfo.fetch>>);
  });

  it('ignora el error de una lectura cancelada sin vaciar la cola nueva', async () => {
    const pendienteNueva: MensajeTextoPendiente = {
      idLocal: 'local-text-client-2',
      conversacionId: 'chat-2',
      tipo: 'viaje',
      contenido: 'Ya llegué',
      clientId: 'client-2',
      creado: '2026-11-01T12:10:00.000Z',
      autorId: 'usuario-2',
      autorNombre: 'Ana',
    };
    const lecturaAnterior = promesaDiferida<string | null>();
    const lecturaVigente = promesaDiferida<string | null>();
    const leerDatoLocal = jest.fn()
      .mockReturnValueOnce(lecturaAnterior.promesa)
      .mockReturnValueOnce(lecturaVigente.promesa);
    const guardarDatoLocal = jest.fn().mockResolvedValue(undefined);
    const cargarConversaciones = jest.fn().mockResolvedValue(undefined);
    const enviarMensaje = jest.fn().mockResolvedValue({} as MensajeChatDto);
    const fetchRed = NetInfo.fetch as jest.MockedFunction<typeof NetInfo.fetch>;
    fetchRed.mockResolvedValue({
      isConnected: false,
      isInternetReachable: false,
    } as Awaited<ReturnType<typeof NetInfo.fetch>>);

    const { result, rerender } = renderHook(
      ({ usuarioId }: { usuarioId: string }) => {
        const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
        const cola = useColaMensajesOffline({
          usuarioId,
          conversacionActivaId: 'chat-2',
          setMensajes,
          cargarConversaciones,
          leerDatoLocal,
          guardarDatoLocal,
          enviarMensaje,
        });
        return { ...cola, mensajes };
      },
      { initialProps: { usuarioId: 'usuario-1' } },
    );

    await waitFor(() => expect(leerDatoLocal).toHaveBeenCalledTimes(1));
    rerender({ usuarioId: 'usuario-2' });
    await waitFor(() => expect(leerDatoLocal).toHaveBeenCalledTimes(2));

    await act(async () => {
      lecturaVigente.resolver(JSON.stringify([pendienteNueva]));
      await lecturaVigente.promesa;
    });
    await waitFor(() => {
      expect(result.current.colaMensajesOfflineRef.current).toEqual([pendienteNueva]);
    });

    await act(async () => {
      lecturaAnterior.rechazar(new Error('Lectura anterior cancelada'));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current.colaMensajesOfflineRef.current).toEqual([pendienteNueva]);
  });

  it('no modifica la cola de otra cuenta si un envío anterior termina tarde', async () => {
    const pendienteAnterior: MensajeTextoPendiente = {
      idLocal: 'local-text-client-old',
      conversacionId: 'chat-1',
      tipo: 'viaje',
      contenido: 'Mensaje de la cuenta anterior',
      clientId: 'client-old',
      creado: '2026-11-01T12:00:00.000Z',
      autorId: 'usuario-1',
      autorNombre: 'Ana',
    };
    const envioAnterior = promesaDiferida<MensajeChatDto>();
    const leerDatoLocal = jest.fn()
      .mockResolvedValueOnce(JSON.stringify([pendienteAnterior]))
      .mockResolvedValueOnce('[]');
    const enviarMensaje = jest.fn(() => envioAnterior.promesa);
    const guardarDatoLocal = jest.fn().mockResolvedValue(undefined);
    const cargarConversaciones = jest.fn().mockResolvedValue(undefined);

    const { result, rerender } = renderHook(
      ({ usuarioId }: { usuarioId: string }) => {
        const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
        const cola = useColaMensajesOffline({
          usuarioId,
          conversacionActivaId: 'chat-1',
          setMensajes,
          cargarConversaciones,
          leerDatoLocal,
          guardarDatoLocal,
          enviarMensaje,
        });
        return { ...cola, mensajes };
      },
      { initialProps: { usuarioId: 'usuario-1' } },
    );

    await waitFor(() => {
      expect(enviarMensaje).toHaveBeenCalledWith(
        'chat-1',
        'viaje',
        'Mensaje de la cuenta anterior',
        'client-old',
      );
    });

    rerender({ usuarioId: 'usuario-2' });
    await waitFor(() => expect(leerDatoLocal).toHaveBeenCalledTimes(2));
    await waitFor(() => {
      expect(result.current.colaMensajesOfflineRef.current).toEqual([]);
    });

    await act(async () => {
      envioAnterior.resolver({
        id: 'mensaje-servidor-anterior',
        conversacion_id: 'chat-1',
        client_id: 'client-old',
        tipo: 'text',
        contenido: pendienteAnterior.contenido,
        creado: pendienteAnterior.creado,
      } as MensajeChatDto);
      await envioAnterior.promesa;
    });

    expect(result.current.colaMensajesOfflineRef.current).toEqual([]);
    expect(result.current.mensajes).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'mensaje-servidor-anterior' }),
      ]),
    );
    expect(guardarDatoLocal).not.toHaveBeenCalledWith(
      'ruta_compartida_chat_offline_v1_usuario-2',
      expect.any(String),
    );
  });

  it('no inserta en otra conversación un mensaje cuyo reenvío terminó tarde', async () => {
    const pendiente: MensajeTextoPendiente = {
      idLocal: 'local-text-client-1',
      conversacionId: 'chat-1',
      tipo: 'viaje',
      contenido: 'Nos vemos en la terminal',
      clientId: 'client-1',
      creado: '2026-11-01T12:00:00.000Z',
      autorId: 'usuario-1',
      autorNombre: 'Ana',
    };
    const envio = promesaDiferida<MensajeChatDto>();
    const enviarMensaje = jest.fn(() => envio.promesa);
    const leerDatoLocal = jest.fn().mockResolvedValue(JSON.stringify([pendiente]));
    const guardarDatoLocal = jest.fn().mockResolvedValue(undefined);
    const cargarConversaciones = jest.fn().mockResolvedValue(undefined);

    const { result, rerender } = renderHook(
      ({ conversacionId }: { conversacionId: string }) => {
        const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
        const cola = useColaMensajesOffline({
          usuarioId: 'usuario-1',
          conversacionActivaId: conversacionId,
          setMensajes,
          cargarConversaciones,
          leerDatoLocal,
          guardarDatoLocal,
          enviarMensaje,
        });
        return { ...cola, mensajes, setMensajes };
      },
      { initialProps: { conversacionId: 'chat-1' } },
    );

    await waitFor(() => {
      expect(enviarMensaje).toHaveBeenCalledWith(
        'chat-1',
        'viaje',
        'Nos vemos en la terminal',
        'client-1',
      );
    });

    act(() => result.current.setMensajes([]));
    rerender({ conversacionId: 'chat-2' });

    const mensajeEnviado = {
      id: 'mensaje-servidor-chat-1',
      conversacion_id: 'chat-1',
      client_id: 'client-1',
      tipo: 'text',
      contenido: pendiente.contenido,
      creado: pendiente.creado,
    } as MensajeChatDto;

    await act(async () => {
      envio.resolver(mensajeEnviado);
      await envio.promesa;
    });

    expect(result.current.mensajes).toHaveLength(0);
    expect(result.current.mensajes).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'mensaje-servidor-chat-1' }),
      ]),
    );
    expect(guardarDatoLocal).toHaveBeenCalledWith(
      'ruta_compartida_chat_offline_v1_usuario-1',
      '[]',
    );
    expect(cargarConversaciones).toHaveBeenCalledWith(true);
  });

  it('serializa escrituras para que una instantánea vieja no pise la más nueva', async () => {
    const primeraEscritura = promesaDiferida<void>();
    const segundaEscritura = promesaDiferida<void>();
    const guardarDatoLocal = jest.fn()
      .mockImplementationOnce(() => primeraEscritura.promesa)
      .mockImplementationOnce(() => segundaEscritura.promesa);
    const fetchRed = NetInfo.fetch as jest.MockedFunction<typeof NetInfo.fetch>;
    const leerDatoLocal = jest.fn().mockResolvedValue('[]');
    const { result } = renderHook(() => {
      const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
      return useColaMensajesOffline({
        usuarioId: 'usuario-1',
        conversacionActivaId: 'chat-1',
        setMensajes,
        cargarConversaciones: jest.fn().mockResolvedValue(undefined),
        leerDatoLocal,
        guardarDatoLocal,
        enviarMensaje: jest.fn().mockResolvedValue({} as MensajeChatDto),
      });
    });
    await waitFor(() => expect(fetchRed).toHaveBeenCalled());

    const pendienteA: MensajeTextoPendiente = {
      idLocal: 'local-a',
      conversacionId: 'chat-1',
      tipo: 'viaje',
      contenido: 'Primer mensaje',
      clientId: 'client-a',
      creado: '2026-11-01T12:00:00.000Z',
      autorId: 'usuario-1',
      autorNombre: 'Ana',
    };
    const pendienteB: MensajeTextoPendiente = {
      ...pendienteA,
      idLocal: 'local-b',
      contenido: 'Segundo mensaje',
      clientId: 'client-b',
      creado: '2026-11-01T12:01:00.000Z',
    };
    let primera!: Promise<void>;
    let segunda!: Promise<void>;

    act(() => {
      result.current.colaMensajesOfflineRef.current = [pendienteA];
      primera = result.current.persistirColaMensajesOffline();
    });

    // Esperamos a que la primera escritura esté realmente en curso antes de
    // agregar el segundo pendiente y encolar la siguiente instantánea.
    await waitFor(() => expect(guardarDatoLocal).toHaveBeenCalledTimes(1));
    expect(guardarDatoLocal).toHaveBeenNthCalledWith(
      1,
      'ruta_compartida_chat_offline_v1_usuario-1',
      JSON.stringify([pendienteA]),
    );

    act(() => {
      result.current.colaMensajesOfflineRef.current = [pendienteA, pendienteB];
      segunda = result.current.persistirColaMensajesOffline();
    });

    await act(async () => {
      primeraEscritura.resolver(undefined);
      await primera;
    });

    await waitFor(() => expect(guardarDatoLocal).toHaveBeenCalledTimes(2));
    expect(guardarDatoLocal).toHaveBeenNthCalledWith(
      2,
      'ruta_compartida_chat_offline_v1_usuario-1',
      JSON.stringify([pendienteA, pendienteB]),
    );

    await act(async () => {
      segundaEscritura.resolver(undefined);
      await segunda;
    });
  });


  it('restaura un pendiente sin perder altas concurrentes cuando falla el guardado', async () => {
    const pendienteA: MensajeTextoPendiente = {
      idLocal: 'local-a',
      conversacionId: 'chat-1',
      tipo: 'viaje',
      contenido: 'Mensaje que se estaba reenviando',
      clientId: 'client-a',
      creado: '2026-11-01T12:00:00.000Z',
      autorId: 'usuario-1',
      autorNombre: 'Ana',
    };
    const pendienteB: MensajeTextoPendiente = {
      ...pendienteA,
      idLocal: 'local-b',
      contenido: 'Mensaje agregado en paralelo',
      clientId: 'client-b',
      creado: '2026-11-01T12:01:00.000Z',
    };
    const envio = promesaDiferida<MensajeChatDto>();
    const escrituraAnterior = promesaDiferida<void>();
    const enviarMensaje = jest.fn(() => envio.promesa);
    const guardarDatoLocal = jest.fn()
      .mockImplementationOnce(() => escrituraAnterior.promesa)
      .mockResolvedValue(undefined);
    // Estas dependencias mantienen identidad entre renders, como en PantallaMensajes.
    const cargarConversaciones = jest.fn().mockResolvedValue(undefined);
    const leerDatoLocal = jest.fn().mockResolvedValue(JSON.stringify([pendienteA]));
    const { result } = renderHook(() => {
      const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
      return useColaMensajesOffline({
        usuarioId: 'usuario-1',
        conversacionActivaId: 'chat-1',
        setMensajes,
        cargarConversaciones,
        leerDatoLocal,
        guardarDatoLocal,
        enviarMensaje,
      });
    });

    await waitFor(() => expect(enviarMensaje).toHaveBeenCalledWith(
      'chat-1', 'viaje', pendienteA.contenido, pendienteA.clientId,
    ));
    await act(async () => {
      envio.resolver({
        id: 'mensaje-servidor-a',
        conversacion_id: 'chat-1',
        client_id: pendienteA.clientId,
        tipo: 'text',
        contenido: pendienteA.contenido,
        creado: pendienteA.creado,
      } as MensajeChatDto);
      await envio.promesa;
    });
    await waitFor(() => expect(guardarDatoLocal).toHaveBeenCalledTimes(1));

    let persistenciaNueva!: Promise<void>;
    act(() => {
      result.current.colaMensajesOfflineRef.current = [pendienteB];
      persistenciaNueva = result.current.persistirColaMensajesOffline();
    });

    await act(async () => {
      escrituraAnterior.rechazar(new Error('Almacenamiento temporalmente indisponible'));
      await Promise.resolve();
    });
    await waitFor(() => expect(guardarDatoLocal).toHaveBeenCalledTimes(2));
    expect(result.current.colaMensajesOfflineRef.current).toEqual(
      [pendienteA, pendienteB],
    );
    expect(guardarDatoLocal).toHaveBeenNthCalledWith(
      2,
      'ruta_compartida_chat_offline_v1_usuario-1',
      JSON.stringify([pendienteA, pendienteB]),
    );

    await act(async () => { await persistenciaNueva; });
  });


  it('no restaura la cola anterior si falla su guardado después de cambiar de cuenta', async () => {
    const pendienteAnterior: MensajeTextoPendiente = {
      idLocal: 'local-cuenta-anterior',
      conversacionId: 'chat-1',
      tipo: 'viaje',
      contenido: 'Mensaje de la cuenta anterior',
      clientId: 'client-anterior',
      creado: '2026-11-01T12:00:00.000Z',
      autorId: 'usuario-1',
      autorNombre: 'Ana',
    };
    const pendienteNueva: MensajeTextoPendiente = {
      ...pendienteAnterior,
      idLocal: 'local-cuenta-nueva',
      conversacionId: 'chat-2',
      contenido: 'Mensaje de la cuenta nueva',
      clientId: 'client-nuevo',
      autorId: 'usuario-2',
      autorNombre: 'María',
    };
    const envioAnterior = promesaDiferida<MensajeChatDto>();
    const envioNuevo = promesaDiferida<MensajeChatDto>();
    const escrituraAnterior = promesaDiferida<void>();
    const enviarMensaje = jest.fn((id: string) => (
      id === 'chat-1' ? envioAnterior.promesa : envioNuevo.promesa
    ));
    const guardarDatoLocal = jest.fn()
      .mockImplementationOnce(() => escrituraAnterior.promesa)
      .mockResolvedValue(undefined);
    const leerDatoLocal = jest.fn()
      .mockResolvedValueOnce(JSON.stringify([pendienteAnterior]))
      .mockResolvedValueOnce(JSON.stringify([pendienteNueva]));
    const { result, rerender } = renderHook(
      ({ usuarioId }: { usuarioId: string }) => {
        const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
        return {
          ...useColaMensajesOffline({
            usuarioId,
            conversacionActivaId: usuarioId === 'usuario-1' ? 'chat-1' : 'chat-2',
            setMensajes,
            cargarConversaciones: jest.fn().mockResolvedValue(undefined),
            leerDatoLocal,
            guardarDatoLocal,
            enviarMensaje,
          }),
          mensajes,
        };
      },
      { initialProps: { usuarioId: 'usuario-1' } },
    );

    await waitFor(() => expect(enviarMensaje).toHaveBeenCalledWith(
      'chat-1', 'viaje', pendienteAnterior.contenido, pendienteAnterior.clientId,
    ));
    await act(async () => {
      envioAnterior.resolver({
        id: 'mensaje-servidor-anterior',
        conversacion_id: 'chat-1',
        client_id: pendienteAnterior.clientId,
        tipo: 'text',
        contenido: pendienteAnterior.contenido,
        creado: pendienteAnterior.creado,
      } as MensajeChatDto);
      await envioAnterior.promesa;
    });
    await waitFor(() => expect(guardarDatoLocal).toHaveBeenCalledTimes(1));

    rerender({ usuarioId: 'usuario-2' });
    await waitFor(() => expect(leerDatoLocal).toHaveBeenCalledTimes(2));
    await waitFor(() => {
      expect(result.current.colaMensajesOfflineRef.current).toEqual([pendienteNueva]);
    });

    await act(async () => {
      escrituraAnterior.rechazar(new Error('No se pudo guardar la cuenta anterior'));
      await Promise.resolve();
    });

    expect(result.current.colaMensajesOfflineRef.current).toEqual([pendienteNueva]);
    expect(result.current.mensajes).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'mensaje-servidor-anterior' }),
      ]),
    );

    await act(async () => {
      envioNuevo.resolver({
        id: 'mensaje-servidor-nuevo',
        conversacion_id: 'chat-2',
        client_id: pendienteNueva.clientId,
        tipo: 'text',
        contenido: pendienteNueva.contenido,
        creado: pendienteNueva.creado,
      } as MensajeChatDto);
      await envioNuevo.promesa;
    });
  });


  it('no escribe bajo la clave anterior la cola hidratada de otra cuenta', async () => {
    const pendienteAnterior: MensajeTextoPendiente = {
      idLocal: 'local-user-1',
      conversacionId: 'chat-1',
      tipo: 'viaje',
      contenido: 'Pendiente anterior',
      clientId: 'client-user-1',
      creado: '2026-11-01T12:00:00.000Z',
      autorId: 'usuario-1',
      autorNombre: 'Ana',
    };
    const pendienteNuevo: MensajeTextoPendiente = {
      ...pendienteAnterior,
      idLocal: 'local-user-2',
      conversacionId: 'chat-2',
      contenido: 'Pendiente nuevo',
      clientId: 'client-user-2',
      autorId: 'usuario-2',
      autorNombre: 'María',
    };
    const escrituraEnCurso = promesaDiferida<void>();
    const guardarDatoLocal = jest.fn()
      .mockImplementationOnce(() => escrituraEnCurso.promesa)
      .mockResolvedValue(undefined);
    const leerDatoLocal = jest.fn()
      .mockResolvedValueOnce(JSON.stringify([pendienteAnterior]))
      .mockResolvedValueOnce(JSON.stringify([pendienteNuevo]));
    const fetchRed = NetInfo.fetch as jest.MockedFunction<typeof NetInfo.fetch>;
    fetchRed.mockResolvedValue({
      isConnected: false,
      isInternetReachable: false,
    } as Awaited<ReturnType<typeof NetInfo.fetch>>);

    const { result, rerender } = renderHook(
      ({ usuarioId }: { usuarioId: string }) => {
        const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
        return {
          ...useColaMensajesOffline({
            usuarioId,
            conversacionActivaId: usuarioId === 'usuario-1' ? 'chat-1' : 'chat-2',
            setMensajes,
            cargarConversaciones: jest.fn().mockResolvedValue(undefined),
            leerDatoLocal,
            guardarDatoLocal,
            enviarMensaje: jest.fn().mockResolvedValue({} as MensajeChatDto),
          }),
          mensajes,
        };
      },
      { initialProps: { usuarioId: 'usuario-1' } },
    );

    await waitFor(() => {
      expect(result.current.colaMensajesOfflineRef.current).toEqual([pendienteAnterior]);
    });

    let primera!: Promise<void>;
    let segunda!: Promise<void>;
    act(() => {
      result.current.colaMensajesOfflineRef.current = [pendienteAnterior];
      primera = result.current.persistirColaMensajesOffline();
    });
    await waitFor(() => expect(guardarDatoLocal).toHaveBeenCalledTimes(1));

    act(() => {
      segunda = result.current.persistirColaMensajesOffline();
    });
    rerender({ usuarioId: 'usuario-2' });

    await waitFor(() => {
      expect(result.current.colaMensajesOfflineRef.current).toEqual([pendienteNuevo]);
    });

    await act(async () => {
      escrituraEnCurso.resolver(undefined);
      await primera;
    });
    await segunda;

    expect(guardarDatoLocal).toHaveBeenCalledTimes(1);
    expect(guardarDatoLocal).toHaveBeenCalledWith(
      'ruta_compartida_chat_offline_v1_usuario-1',
      JSON.stringify([pendienteAnterior]),
    );
    expect(guardarDatoLocal).not.toHaveBeenCalledWith(
      'ruta_compartida_chat_offline_v1_usuario-1',
      JSON.stringify([pendienteNuevo]),
    );
  });

});
