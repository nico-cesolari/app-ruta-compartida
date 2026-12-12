// Archivo: mobile/src/presentation/hooks/useEnvioTextoChat.ts
import { useCallback, useLayoutEffect, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { TipoConversacionChat } from '../../modules/mensajeria';
import type { MensajeChatDto, MensajeTextoPendiente } from './useColaMensajesOffline';
import { mensajeLocalDesdeCola } from '../utils/MensajeLocalDesdeCola';

interface OpcionesEnvioTextoChat {
  conversacionId: string | null;
  tipoConversacion: TipoConversacionChat;
  texto: string;
  usuarioId?: string;
  usuarioNombre?: string;
  setTexto: Dispatch<SetStateAction<string>>;
  setMensajes: Dispatch<SetStateAction<MensajeChatDto[]>>;
  setError: Dispatch<SetStateAction<string | null>>;
  colaMensajesOfflineRef: MutableRefObject<MensajeTextoPendiente[]>;
  persistirColaMensajesOffline: () => Promise<void>;
  cargarConversaciones: (forzar?: boolean) => Promise<void>;
  comprobarConexion: () => Promise<boolean>;
  enviarMensaje: (
    conversacionId: string,
    tipo: TipoConversacionChat,
    contenido: string,
    clientId: string,
  ) => Promise<MensajeChatDto>;
  enviarIndicadorEscritura: (activo: boolean) => void;
  fijarUltimoMensaje: () => void;
}

interface ContextoEnvio {
  usuarioId?: string;
  conversacionId: string | null;
}

function crearClaveContexto(usuarioId: string | undefined, conversacionId: string): string {
  return JSON.stringify([usuarioId ?? null, conversacionId]);
}

function mismoUsuario(
  contextoActualRef: MutableRefObject<ContextoEnvio>,
  usuarioId: string | undefined,
): boolean {
  return contextoActualRef.current.usuarioId === usuarioId;
}

function mismaConversacion(
  contextoActualRef: MutableRefObject<ContextoEnvio>,
  usuarioId: string | undefined,
  conversacionId: string,
): boolean {
  return mismoUsuario(contextoActualRef, usuarioId)
    && contextoActualRef.current.conversacionId === conversacionId;
}

function hayEnvioActivo(envios: Map<string, string>, clave: string): boolean {
  for (const claveActiva of envios.values()) {
    if (claveActiva === clave) return true;
  }
  return false;
}

function crearMetadatosMensajePendiente() {
  const marcaTiempo = Date.now().toString(36);
  const aleatorio = Math.random().toString(36).slice(2, 10);
  return {
    clientId: `chat-${marcaTiempo}-${aleatorio}`,
    creado: new Date().toISOString(),
  };
}

/** Envío optimista aislado por usuario y conversación, con persistencia offline idempotente. */
export function useEnvioTextoChat({
  conversacionId,
  tipoConversacion,
  texto,
  usuarioId,
  usuarioNombre,
  setTexto,
  setMensajes,
  setError,
  colaMensajesOfflineRef,
  persistirColaMensajesOffline,
  cargarConversaciones,
  comprobarConexion,
  enviarMensaje,
  enviarIndicadorEscritura,
  fijarUltimoMensaje,
}: OpcionesEnvioTextoChat) {
  const enviosActivosRef = useRef(new Map<string, string>());
  const [contextosEnviando, setContextosEnviando] = useState<Set<string>>(() => new Set());
  const contextoActualRef = useRef<ContextoEnvio>({ usuarioId, conversacionId });

  useLayoutEffect(() => {
    contextoActualRef.current = { usuarioId, conversacionId };
  }, [usuarioId, conversacionId]);

  const iniciarEnvio = useCallback((clientId: string, clave: string) => {
    enviosActivosRef.current.set(clientId, clave);
    setContextosEnviando(actuales => {
      if (actuales.has(clave)) return actuales;
      const siguientes = new Set(actuales);
      siguientes.add(clave);
      return siguientes;
    });
  }, []);

  const finalizarEnvio = useCallback((clientId: string, clave: string) => {
    enviosActivosRef.current.delete(clientId);
    if (hayEnvioActivo(enviosActivosRef.current, clave)) return;
    setContextosEnviando(actuales => {
      if (!actuales.has(clave)) return actuales;
      const siguientes = new Set(actuales);
      siguientes.delete(clave);
      return siguientes;
    });
  }, []);

  const claveContextoActual = conversacionId
    ? crearClaveContexto(usuarioId, conversacionId)
    : null;
  const enviando = Boolean(claveContextoActual && contextosEnviando.has(claveContextoActual));

  const enviar = useCallback(async () => {
    if (!conversacionId || !texto.trim()) return;
    const clave = crearClaveContexto(usuarioId, conversacionId);
    if (hayEnvioActivo(enviosActivosRef.current, clave)) return;

    const contenido = texto.trim();
    const marca = crearMetadatosMensajePendiente();
    const pendiente: MensajeTextoPendiente = {
      idLocal: `local-text-${marca.clientId}`,
      conversacionId,
      tipo: tipoConversacion,
      contenido,
      clientId: marca.clientId,
      creado: marca.creado,
      autorId: usuarioId ?? '',
      autorNombre: usuarioNombre ?? 'Vos',
    };

    iniciarEnvio(marca.clientId, clave);
    setMensajes(actuales => [
      { ...mensajeLocalDesdeCola(pendiente), estado_envio: 'sending' },
      ...actuales,
    ]);
    fijarUltimoMensaje();
    setTexto('');
    enviarIndicadorEscritura(false);
    setError(null);

    try {
      const conectado = await comprobarConexion().catch(() => false);
      if (!mismoUsuario(contextoActualRef, usuarioId)) return;

      if (!conectado) {
        colaMensajesOfflineRef.current = [
          ...colaMensajesOfflineRef.current.filter(item => item.clientId !== marca.clientId),
          pendiente,
        ];
        try {
          await persistirColaMensajesOffline();
        } catch {
          if (mismaConversacion(contextoActualRef, usuarioId, conversacionId)) {
            setError('No pudimos guardar el mensaje para enviarlo cuando vuelva la conexión.');
          }
        }
        setMensajes(actuales => {
          if (!mismaConversacion(contextoActualRef, usuarioId, conversacionId)) return actuales;
          return actuales.map(m =>
            m.id === pendiente.idLocal ? { ...m, estado_envio: 'failed' } : m,
          );
        });
        return;
      }

      const enviado = await enviarMensaje(conversacionId, tipoConversacion, contenido, marca.clientId);
      if (!mismoUsuario(contextoActualRef, usuarioId)) return;
      setMensajes(actuales => {
        if (!mismaConversacion(contextoActualRef, usuarioId, conversacionId)) return actuales;
        return [
          enviado,
          ...actuales.filter(m => m.id !== pendiente.idLocal && m.client_id !== marca.clientId),
        ];
      });
      void cargarConversaciones(true).catch(() => undefined);
    } catch (error) {
      if (!mismoUsuario(contextoActualRef, usuarioId)) return;
      const conectado = await comprobarConexion().catch(() => false);
      if (!mismoUsuario(contextoActualRef, usuarioId)) return;

      let falloPersistencia = false;
      if (!conectado) {
        colaMensajesOfflineRef.current = [
          ...colaMensajesOfflineRef.current.filter(item => item.clientId !== marca.clientId),
          pendiente,
        ];
        try {
          await persistirColaMensajesOffline();
        } catch {
          falloPersistencia = true;
        }
      }
      if (mismaConversacion(contextoActualRef, usuarioId, conversacionId)) {
        setMensajes(actuales => actuales.map(m =>
          m.id === pendiente.idLocal ? { ...m, estado_envio: 'failed' } : m,
        ));
        setError(
          falloPersistencia
            ? 'No pudimos guardar el mensaje para reintentarlo. Mantené abierta la conversación y volvé a intentarlo.'
            : error instanceof Error ? error.message : 'No se pudo enviar el mensaje.',
        );
      }
    } finally {
      finalizarEnvio(marca.clientId, clave);
    }
  }, [
    cargarConversaciones, colaMensajesOfflineRef, comprobarConexion, conversacionId,
    enviarIndicadorEscritura, enviarMensaje, finalizarEnvio, fijarUltimoMensaje,
    iniciarEnvio, persistirColaMensajesOffline, setError, setMensajes, setTexto,
    texto, tipoConversacion, usuarioId, usuarioNombre,
  ]);

  const reintentarMensajeTexto = useCallback(async (mensaje: MensajeChatDto) => {
    if (
      !mensaje.client_id
      || mensaje.tipo !== 'text'
      || !conversacionId
      || mensaje.conversacion_id !== conversacionId
      || !usuarioId
      || mensaje.autor_id !== usuarioId
    ) return;

    const guardado = colaMensajesOfflineRef.current.find(item => item.clientId === mensaje.client_id);
    if (guardado && (
      guardado.conversacionId !== conversacionId
      || guardado.autorId !== usuarioId
    )) return;
    const pendiente: MensajeTextoPendiente = guardado ?? {
      idLocal: mensaje.id.startsWith('local-text-') ? mensaje.id : `local-text-${mensaje.client_id}`,
      conversacionId: mensaje.conversacion_id,
      tipo: tipoConversacion,
      contenido: mensaje.contenido,
      clientId: mensaje.client_id,
      creado: mensaje.creado,
      autorId: mensaje.autor_id,
      autorNombre: mensaje.autor_nombre,
    };
    const clave = crearClaveContexto(usuarioId, pendiente.conversacionId);
    if (hayEnvioActivo(enviosActivosRef.current, clave)) return;
    iniciarEnvio(pendiente.clientId, clave);
    if (mismaConversacion(contextoActualRef, usuarioId, pendiente.conversacionId)) setError(null);

    try {
      const conectado = await comprobarConexion().catch(() => false);
      if (!mismoUsuario(contextoActualRef, usuarioId)) return;

      if (!conectado) {
        if (!guardado) colaMensajesOfflineRef.current = [...colaMensajesOfflineRef.current, pendiente];
        try {
          await persistirColaMensajesOffline();
        } catch {
          if (mismaConversacion(contextoActualRef, usuarioId, pendiente.conversacionId)) {
            setError('No pudimos guardar el mensaje para enviarlo cuando vuelva la conexión.');
          }
        }
        setMensajes(actuales => {
          if (!mismaConversacion(contextoActualRef, usuarioId, pendiente.conversacionId)) return actuales;
          return actuales.map(m =>
            m.id === pendiente.idLocal ? { ...m, estado_envio: 'failed' } : m,
          );
        });
        return;
      }

      const enviado = await enviarMensaje(
        pendiente.conversacionId, pendiente.tipo, pendiente.contenido, pendiente.clientId,
      );
      if (!mismoUsuario(contextoActualRef, usuarioId)) return;

      const colaAnterior = colaMensajesOfflineRef.current;
      const colaSinPendiente = colaAnterior.filter(
        item => item.clientId !== pendiente.clientId,
      );
      colaMensajesOfflineRef.current = colaSinPendiente;
      try {
        await persistirColaMensajesOffline();
      } catch {
        // Una respuesta anterior no puede pisar la cola de otra sesión ni borrar altas concurrentes.
        if (mismoUsuario(contextoActualRef, usuarioId)) {
          const colaActual = colaMensajesOfflineRef.current;
          if (colaActual === colaSinPendiente) {
            colaMensajesOfflineRef.current = colaAnterior;
          } else if (!colaActual.some(item => item.clientId === pendiente.clientId)) {
            colaMensajesOfflineRef.current = [...colaActual, pendiente]
              .sort((a, b) => a.creado.localeCompare(b.creado));
          }
        }
        if (mismaConversacion(contextoActualRef, usuarioId, pendiente.conversacionId)) {
          setError('El mensaje se envió, pero no pudimos actualizar la cola local.');
        }
      }
      setMensajes(actuales => {
        if (!mismaConversacion(contextoActualRef, usuarioId, pendiente.conversacionId)) return actuales;
        return [
          enviado,
          ...actuales.filter(m => m.id !== pendiente.idLocal && m.client_id !== pendiente.clientId),
        ].sort((a, b) => b.creado.localeCompare(a.creado));
      });
      void cargarConversaciones(true).catch(() => undefined);
    } catch (error) {
      if (mismoUsuario(contextoActualRef, usuarioId)
        && mismaConversacion(contextoActualRef, usuarioId, pendiente.conversacionId)) {
        setMensajes(actuales => actuales.map(m =>
          m.id === pendiente.idLocal ? { ...m, estado_envio: 'failed' } : m,
        ));
        setError(error instanceof Error ? error.message : 'No se pudo reenviar el mensaje.');
      }
    } finally {
      finalizarEnvio(pendiente.clientId, clave);
    }
  }, [
    cargarConversaciones, colaMensajesOfflineRef, comprobarConexion, enviarMensaje,
    finalizarEnvio, iniciarEnvio, persistirColaMensajesOffline, setError,
    setMensajes, tipoConversacion, usuarioId, conversacionId,
  ]);

  return { enviando, enviar, reintentarMensajeTexto };
}
