// Archivo: mobile/src/modules/mensajeria/domain/ConversacionesChat.ts
/** Modelos propios para el índice de conversaciones del módulo Mensajería. */
export interface ConversacionViaje {
  id: string;
  viajeId: string;
  pasajeroId: string;
  conductorId: string;
  fechaSalida: string;
  origen: string;
  destino: string;
  nombreOtro: string;
  fotoOtro?: string | null;
  ultimoMensaje?: string | null;
  ultimoMensajeFecha?: string | null;
  ultimoMensajeAutorId?: string | null;
  mensajesNoLeidos: number;
}

export interface ConversacionAmigo {
  id: string;
  usuario1Id: string;
  usuario2Id: string;
  otroUsuarioId: string;
  nombreOtro?: string | null;
  emailOtro: string;
  otroEsPasajero?: boolean;
  otroEsConductor?: boolean;
  fotoOtro?: string | null;
  ultimoMensaje?: string | null;
  ultimoMensajeFecha?: string | null;
  ultimoMensajeAutorId?: string | null;
  mensajesNoLeidos: number;
}

export interface ResultadoConversacionesChat {
  viajes: ConversacionViaje[];
  amigos: ConversacionAmigo[];
}

export interface ConversacionesChatRepository {
  listarViajes(): Promise<ConversacionViaje[]>;
  listarAmigos(): Promise<ConversacionAmigo[]>;
}
