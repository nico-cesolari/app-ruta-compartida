// Archivo: mobile/src/data/datasources/viajesApi/dto/MensajeriaDtos.ts
export interface ConversacionDto {
  id: string;
  viaje_id: string;
  pasajero_id: string;
  conductor_id: string;
  fecha_salida: string;
  origen: string;
  destino: string;
  otro_nombre: string;
  otro_foto?: string | null;
  ultimo_mensaje?: string | null;
  ultimo_mensaje_fecha?: string | null;
  ultimo_mensaje_autor_id?: string | null;
  no_leidos: number;
}

export interface AdjuntoMensajeDto {
  url: string;
  thumbnailUrl?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  width?: number | null;
  height?: number | null;
}

export interface ArchivoAdjuntoLocal {
  id: string;
  uri: string;
  name: string;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  /** URI local de miniatura de 400 px; nunca se usa el original en la lista. */
  thumbnailUri?: string;
  tipo: 'image' | 'file' | 'audio';
}

export interface SesionUbicacionChatDto {
  id: string;
  chatId: string;
  senderId: string;
  startedAt: string;
  expiresAt: string;
  lastLat: number | null;
  lastLng: number | null;
  lastUpdatedAt: string | null;
  status: 'active' | 'ended' | 'expired';
}

export interface ReaccionMensajeDto {
  emoji: '👍' | '❤️' | '😂' | '😮' | '😢' | '🙏';
  cantidad: number;
  mia: boolean;
}

export interface MensajeBaseDto {
  id: string;
  conversacion_id: string;
  autor_id: string;
  autor_nombre: string;
  autor_foto?: string | null;
  contenido: string;
  creado: string;
  leido: number;
  entregado?: number | boolean;
  leido_en?: string | null;
  editado_en?: string | null;
  reacciones?: ReaccionMensajeDto[];
  client_id?: string | null;
  location?: { lat: number; lng: number; address: string };
  liveLocation?: SesionUbicacionChatDto;
  adjuntos?: AdjuntoMensajeDto[];
  pie_foto?: string;
  estado_envio?: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  progreso?: number;
}

/** Forma del mensaje que llega desde el backend antes de normalizar el tipo de texto. */

export interface MensajeDtoWire extends MensajeBaseDto {
  tipo?: 'text' | 'image' | 'file' | 'audio' | 'location' | 'live_location';
}

/** Modelo discriminado usado en la UI: cada tipo de mensaje declara su propio contenido. */

export type MensajeDto =
  | (MensajeBaseDto & { tipo: 'text'; location?: never; liveLocation?: never })
  | (MensajeBaseDto & { tipo: 'image'; location?: never; liveLocation?: never })
  | (MensajeBaseDto & { tipo: 'file'; location?: never; liveLocation?: never })
  | (MensajeBaseDto & { tipo: 'audio'; location?: never; liveLocation?: never })
  | (MensajeBaseDto & { tipo: 'location'; location: { lat: number; lng: number; address: string }; liveLocation?: never })
  | (MensajeBaseDto & { tipo: 'live_location'; liveLocation: SesionUbicacionChatDto; location?: never });

export interface ConversacionAmigoDto {
  id: string;
  usuario_1_id: string;
  usuario_2_id: string;
  otro_usuario_id: string;
  otro_nombre?: string | null;
  otro_email: string;
  otro_es_pasajero?: boolean | number;
  otro_es_conductor?: boolean | number;
  otro_foto?: string | null;
  ultimo_mensaje?: string | null;
  ultimo_mensaje_fecha?: string | null;
  ultimo_mensaje_autor_id?: string | null;
  no_leidos: number;
}


/** Array de mensajes que conserva metadatos de paginación sin alterar los DTO individuales. */
export type MensajesPaginaDto = MensajeDto[] & {
  hayMasAnteriores?: boolean;
  cursorAnterior?: string | null;
};
