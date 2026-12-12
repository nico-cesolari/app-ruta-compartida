// Archivo: mobile/src/modules/mensajeria/presentation/useChatEnTiempoReal.ts
/**
 * Archivo: mobile/src/presentation/hooks/useChatEnTiempoReal.ts
 * Responsabilidad: Coordina WebSocket, reconexión, conectividad y sondeo de respaldo del chat.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

import type { TipoConversacionChat } from '../domain/TipoConversacion';
import { interpretarEventoChatSocket } from '../application/InterpretarEventoChatSocket';

export type { TipoConversacionChat } from '../domain/TipoConversacion';

export interface ServiciosChatEnTiempoReal {
  obtenerToken: () => Promise<string | null>;
  marcarConversacionLeida: (
    id: string, tipo: TipoConversacionChat,
  ) => Promise<{ ok: boolean; mensaje_ids: string[] }>;
  apiBaseUrl: string;
}

interface UseChatEnTiempoRealProps {
  servicios: ServiciosChatEnTiempoReal;
  activaPantalla: boolean;
  conversacionId: string | null;
  tipoConversacion: TipoConversacionChat;
  usuarioId?: string | null;
  cargarMensajes: (id: string, tipo: TipoConversacionChat) => Promise<boolean>;
  cargarConversaciones: (forzar?: boolean) => Promise<void>;
  procesarColaOffline: () => void;
  marcarEntregado: (id: string) => void;
  marcarLeidos: (ids: string[]) => void;
  actualizarMensajeEditado: (id: string, contenido: string, editadoEn: string) => void;
  informarError: (mensaje: string) => void;
}

/** Mantiene el comportamiento de conexión actual y deja el transporte fuera de la pantalla. */
export function useChatEnTiempoReal({
  servicios,
  activaPantalla,
  conversacionId,
  tipoConversacion,
  usuarioId,
  cargarMensajes,
  cargarConversaciones,
  procesarColaOffline,
  marcarEntregado,
  marcarLeidos,
  actualizarMensajeEditado,
  informarError,
}: UseChatEnTiempoRealProps) {
  const socketRef = useRef<WebSocket | null>(null);
  const temporizadorReconectarRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const temporizadorEscribiendoRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [socketConectado, setSocketConectado] = useState(false);
  const [redDisponible, setRedDisponible] = useState<boolean | null>(null);
  const [contactoEscribiendo, setContactoEscribiendo] = useState(false);

  const enviarIndicadorEscritura = useCallback((activo: boolean) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'typing', active: activo }));
    }
  }, []);

  const cargarYMarcarLeidos = useCallback(async (
    id: string, tipo: TipoConversacionChat,
  ) => {
    const cargados = await cargarMensajes(id, tipo);
    if (
      !cargados || !activaPantalla
      || conversacionId !== id || tipoConversacion !== tipo
    ) return;
    try {
      const resultado = await servicios.marcarConversacionLeida(id, tipo);
      if (resultado.ok && resultado.mensaje_ids.length > 0) {
        marcarLeidos(resultado.mensaje_ids);
      }
    } catch {
      // Los sondeos siguientes vuelven a intentar el recibo sin bloquear la lectura.
    }
  }, [
    cargarMensajes, activaPantalla, conversacionId, tipoConversacion,
    servicios, marcarLeidos,
  ]);

  // La lista se refresca al entrar y cada 15 segundos, manteniendo la política previa.
  useEffect(() => {
    if (!activaPantalla) return;
    const cargaInicial = setTimeout(() => { void cargarConversaciones(); }, 0);
    const intervalo = setInterval(() => { void cargarConversaciones(true); }, 15000);
    return () => {
      clearTimeout(cargaInicial);
      clearInterval(intervalo);
    };
  }, [activaPantalla, cargarConversaciones]);

  // Canal en tiempo real: el token se envía como primer frame para React Native.
  useEffect(() => {
    if (!activaPantalla || !conversacionId || !usuarioId) return;

    let desmontado = false;
    let socket: WebSocket | null = null;
    let intervaloPing: ReturnType<typeof setInterval> | null = null;
    let demoraReconectar = 1000;

    const limpiarTemporizadores = () => {
      if (intervaloPing) {
        clearInterval(intervaloPing);
        intervaloPing = null;
      }
      if (temporizadorReconectarRef.current) {
        clearTimeout(temporizadorReconectarRef.current);
        temporizadorReconectarRef.current = null;
      }
    };

    const programarReconexion = () => {
      if (desmontado) return;
      temporizadorReconectarRef.current = setTimeout(() => {
        demoraReconectar = Math.min(demoraReconectar * 2, 15000);
        void conectar();
      }, demoraReconectar);
    };

    const conectar = async () => {
      try {
        const token = await servicios.obtenerToken();
        if (desmontado) return;
        if (!token) {
          programarReconexion();
          return;
        }

        const base = servicios.apiBaseUrl.replace(/\/$/, '').replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
        socket = new WebSocket(`${base}/ws/chat/${tipoConversacion}/${encodeURIComponent(conversacionId)}`);
        socketRef.current = socket;

        socket.onopen = () => {
          if (desmontado || !socket) return;
          socket.send(JSON.stringify({ token }));
          intervaloPing = setInterval(() => {
            if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'ping' }));
          }, 25000);
        };

        socket.onmessage = evento => {
          if (desmontado) return;
          const dato = interpretarEventoChatSocket(String(evento.data));
          if (!dato) return;

          if (dato.type === 'auth') {
            demoraReconectar = 1000;
            setSocketConectado(true);
          } else if (dato.type === 'message_new') {
            void cargarYMarcarLeidos(conversacionId, tipoConversacion);
            void cargarConversaciones(true);
          } else if (dato.type === 'message_delivered' && dato.message_id) {
            marcarEntregado(dato.message_id);
          } else if (dato.type === 'messages_read' && Array.isArray(dato.message_ids)) {
            marcarLeidos(dato.message_ids);
          } else if (
            dato.type === 'message_edited' && dato.message_id
            && typeof dato.contenido === 'string' && dato.editado_en
          ) {
            actualizarMensajeEditado(dato.message_id, dato.contenido, dato.editado_en);
            void cargarConversaciones(true);
          } else if (dato.type === 'message_reactions_updated') {
            void cargarMensajes(conversacionId, tipoConversacion);
          } else if (dato.type === 'typing' && dato.user_id !== usuarioId) {
            setContactoEscribiendo(Boolean(dato.active));
            if (temporizadorEscribiendoRef.current) clearTimeout(temporizadorEscribiendoRef.current);
            if (dato.active) {
              temporizadorEscribiendoRef.current = setTimeout(() => setContactoEscribiendo(false), 3500);
            }
          } else if (dato.type === 'error') {
            informarError('No se pudo mantener la conexión en tiempo real. Seguimos actualizando los mensajes.');
          }
        };

        socket.onerror = () => {
          // El fallback HTTP sigue activo si el servidor no admite conexiones persistentes.
        };
        socket.onclose = eventoCierre => {
          setSocketConectado(false);
          limpiarTemporizadores();
          if (socketRef.current === socket) socketRef.current = null;
          if (eventoCierre.code === 4401) {
            if (!desmontado) informarError('Tu sesión venció. Volvé a iniciar sesión para seguir chateando.');
            return;
          }
          if (eventoCierre.code === 4403 || eventoCierre.code === 4404) {
            if (!desmontado) informarError('No tenés acceso a esta conversación.');
            return;
          }
          programarReconexion();
        };
      } catch {
        programarReconexion();
      }
    };

    void conectar();
    void cargarYMarcarLeidos(conversacionId, tipoConversacion);
    return () => {
      desmontado = true;
      setSocketConectado(false);
      limpiarTemporizadores();
      if (temporizadorEscribiendoRef.current) {
        clearTimeout(temporizadorEscribiendoRef.current);
        temporizadorEscribiendoRef.current = null;
      }
      setContactoEscribiendo(false);
      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onclose = null;
        if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) socket.close();
      }
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [servicios, conversacionId, activaPantalla, tipoConversacion, usuarioId, cargarYMarcarLeidos, cargarConversaciones, marcarEntregado, marcarLeidos, actualizarMensajeEditado, informarError]);

  // Sondeo de respaldo de mensajes incluso cuando el socket parece abierto.
  useEffect(() => {
    if (!activaPantalla || !conversacionId || redDisponible === false) return;
    const intervalo = setInterval(() => {
      void cargarYMarcarLeidos(conversacionId, tipoConversacion);
      if (socketRef.current?.readyState !== WebSocket.OPEN) {
        void cargarConversaciones(true);
      }
    }, 15000);
    return () => clearInterval(intervalo);
  }, [conversacionId, activaPantalla, tipoConversacion, redDisponible, cargarYMarcarLeidos, cargarConversaciones]);

  // Recupera eventos perdidos al volver de segundo plano.
  useEffect(() => {
    if (!activaPantalla || !conversacionId) return;
    const suscripcion = AppState.addEventListener('change', estado => {
      if (estado !== 'active') return;
      void cargarYMarcarLeidos(conversacionId, tipoConversacion);
      void cargarConversaciones(true);
      procesarColaOffline();
    });
    return () => suscripcion.remove();
  }, [conversacionId, activaPantalla, tipoConversacion, cargarYMarcarLeidos, cargarConversaciones, procesarColaOffline]);

  // Mantiene el estado de red y actualiza el chat al recuperar conectividad.
  useEffect(() => {
    let vigente = true;
    void NetInfo.fetch().then(estado => {
      if (vigente) setRedDisponible(estado.isConnected === true && estado.isInternetReachable !== false);
    }).catch(() => {
      if (vigente) setRedDisponible(false);
    });
    const suscripcion = NetInfo.addEventListener(estado => {
      const conectada = estado.isConnected === true && estado.isInternetReachable !== false;
      setRedDisponible(conectada);
      if (conectada) {
        procesarColaOffline();
        if (activaPantalla && conversacionId) {
          void cargarYMarcarLeidos(conversacionId, tipoConversacion);
          void cargarConversaciones(true);
        }
      }
    });
    return () => {
      vigente = false;
      suscripcion();
    };
  }, [conversacionId, activaPantalla, tipoConversacion, cargarYMarcarLeidos, cargarConversaciones, procesarColaOffline]);

  return { socketConectado, redDisponible, contactoEscribiendo, enviarIndicadorEscritura };
}
