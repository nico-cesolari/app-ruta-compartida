// Archivo: mobile/src/modules/amigos/domain/Amistad.ts
/** Forma compacta de un amigo usada por el formulario de pasajeros de una reserva. */
export interface AmigoReservaDto {
  google_id: string;
  nombre?: string | null;
  email: string;
  foto?: string | null;
}

export interface Amigo {
  id: string;
  nombre?: string | null;
  email: string;
  foto?: string | null;
  amistadDesde?: string;
  conversacionId?: string | null;
  ultimoMensaje?: string | null;
  mensajesNoLeidos: number;
}

export interface SolicitudAmistad {
  id: string;
  usuarioId: string;
  nombre?: string | null;
  email: string;
  foto?: string | null;
  creada: string;
  direccion: 'recibida' | 'enviada';
}

export interface InvitacionAmistad {
  codigo: string;
  url: string;
  expira: string;
  mensaje: string;
}

export interface VistaInvitacionAmistad {
  codigo: string;
  nombreInvitador: string;
  fotoInvitador?: string | null;
  expira: string;
  estado: 'pendiente' | 'aceptada' | 'rechazada' | 'vencida';
  mensaje: string;
}

export interface ResultadoAceptarInvitacion {
  amigoId: string;
  conversacionId: string;
}
