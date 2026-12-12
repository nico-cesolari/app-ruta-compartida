// Archivo: mobile/src/presentation/hooks/useCompartirUbicacionChat.ts
import { useCallback, type Dispatch, type SetStateAction } from 'react';
import type { SesionUbicacionChatDto } from '../../data/datasources/ViajesApi';
import type { ResultadoSeguimientoFondo } from '../../core/location/ChatLocationTask';
import type { TipoConversacionChat } from '../../modules/mensajeria';
import type { MensajeChatDto } from './useColaMensajesOffline';

type DuracionUbicacionChat = '15m' | '1h' | 'viaje';
interface CoordenadasUbicacionChat { lat: number; lng: number; }
interface UbicacionFijaChat extends CoordenadasUbicacionChat { address: string; }

interface OpcionesCompartirUbicacionChat {
  conversacionId: string | null;
  tipoConversacion: TipoConversacionChat;
  usuarioId?: string;
  usuarioNombre?: string;
  apiBaseUrl: string;
  setMensajes: Dispatch<SetStateAction<MensajeChatDto[]>>;
  enviarUbicacionFijaApi: (
    conversacionId: string,
    tipo: TipoConversacionChat,
    ubicacion: UbicacionFijaChat,
  ) => Promise<{ id: string; address: string; createdAt: string; lat: number; lng: number }>;
  iniciarSesionUbicacionApi: (
    conversacionId: string,
    tipo: TipoConversacionChat,
    datos: { duracion: DuracionUbicacionChat; lat: number; lng: number },
  ) => Promise<SesionUbicacionChatDto>;
  iniciarSeguimiento: (sesion: {
    sessionId: string;
    conversationId: string;
    expiresAt: string;
    apiBaseUrl: string;
  }) => Promise<ResultadoSeguimientoFondo>;
  abrirAjustes: () => Promise<unknown>;
  fijarUltimoMensaje: () => void;
  cargarConversaciones: () => Promise<void>;
  alertar: (
    titulo: string,
    mensaje: string,
    acciones?: { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }[],
  ) => void;
}

/** Orquesta ubicación fija y sesiones de ubicación en tiempo real del chat. */
export function useCompartirUbicacionChat({
  conversacionId,
  tipoConversacion,
  usuarioId,
  usuarioNombre,
  apiBaseUrl,
  setMensajes,
  enviarUbicacionFijaApi,
  iniciarSesionUbicacionApi,
  iniciarSeguimiento,
  abrirAjustes,
  fijarUltimoMensaje,
  cargarConversaciones,
  alertar,
}: OpcionesCompartirUbicacionChat) {
  const enviarUbicacion = useCallback(async (ubicacion: UbicacionFijaChat) => {
    if (!conversacionId) throw new Error('Abrí una conversación para compartir ubicación.');
    const mensaje = await enviarUbicacionFijaApi(conversacionId, tipoConversacion, ubicacion);
    setMensajes(actuales => [{
      id: mensaje.id,
      conversacion_id: conversacionId,
      autor_id: usuarioId ?? '',
      autor_nombre: usuarioNombre ?? 'Vos',
      contenido: mensaje.address || 'Ubicación compartida',
      creado: mensaje.createdAt,
      leido: 0,
      tipo: 'location',
      location: { lat: mensaje.lat, lng: mensaje.lng, address: mensaje.address },
      estado_envio: 'sent',
    } as MensajeChatDto, ...actuales]);
    fijarUltimoMensaje();
    void cargarConversaciones();
  }, [
    cargarConversaciones, conversacionId, enviarUbicacionFijaApi,
    fijarUltimoMensaje, setMensajes, tipoConversacion, usuarioId, usuarioNombre,
  ]);

  const iniciarUbicacionTiempoReal = useCallback(async (
    duracion: DuracionUbicacionChat,
    ubicacion: CoordenadasUbicacionChat,
  ) => {
    if (!conversacionId) throw new Error('Abrí un chat de viaje para compartir ubicación.');
    if (tipoConversacion !== 'viaje') {
      throw new Error('La ubicación en tiempo real requiere una conversación de viaje con reserva confirmada.');
    }

    const sesion = await iniciarSesionUbicacionApi(conversacionId, tipoConversacion, { duracion, ...ubicacion });
    const estadoFondo = await iniciarSeguimiento({
      sessionId: sesion.id,
      conversationId: conversacionId,
      expiresAt: sesion.expiresAt,
      apiBaseUrl,
    });
    if (estadoFondo === 'expo-go') {
      alertar(
        'Ubicación en tiempo real activa',
        'La ubicación se va a actualizar mientras Ruta Compartida esté abierta. Expo Go no permite mantener el seguimiento en segundo plano; para eso instalá una build nativa de desarrollo o la app instalada.',
      );
    } else if (estadoFondo === 'solo-primer-plano') {
      alertar(
        'Ubicación en tiempo real',
        'La ubicación se actualiza mientras la app esté abierta. Para intentar compartirla al salir de la app, habilitá el permiso de ubicación en segundo plano en Ajustes.',
        [
          { text: 'Seguir', style: 'cancel' },
          { text: 'Abrir ajustes', onPress: () => { void abrirAjustes(); } },
        ],
      );
    }

    setMensajes(actuales => [{
      id: 'live-' + sesion.id,
      conversacion_id: conversacionId,
      autor_id: usuarioId ?? '',
      autor_nombre: usuarioNombre ?? 'Vos',
      contenido: 'Ubicación en tiempo real',
      creado: sesion.startedAt,
      leido: 0,
      tipo: 'live_location',
      liveLocation: sesion,
      estado_envio: 'sent',
    } as MensajeChatDto, ...actuales]);
    fijarUltimoMensaje();
    void cargarConversaciones();
  }, [
    alertar, apiBaseUrl, abrirAjustes, cargarConversaciones, conversacionId,
    fijarUltimoMensaje, iniciarSeguimiento, iniciarSesionUbicacionApi,
    setMensajes, tipoConversacion, usuarioId, usuarioNombre,
  ]);

  return { enviarUbicacion, iniciarUbicacionTiempoReal };
}
