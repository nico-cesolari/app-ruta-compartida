// Archivo: mobile/src/modules/amigos/domain/AmigosRepository.ts
import type {
  Amigo,
  InvitacionAmistad,
  ResultadoAceptarInvitacion,
  SolicitudAmistad,
  VistaInvitacionAmistad,
} from './Amistad';

export interface AmigosRepository {
  listarAmigos(): Promise<Amigo[]>;
  listarSolicitudes(): Promise<SolicitudAmistad[]>;
  obtenerInvitacion(codigo: string): Promise<VistaInvitacionAmistad>;
  crearInvitacion(): Promise<InvitacionAmistad>;
  aceptarInvitacion(codigo: string): Promise<ResultadoAceptarInvitacion>;
  rechazarInvitacion(codigo: string): Promise<void>;
  aceptarSolicitud(id: string): Promise<void>;
  rechazarSolicitud(id: string): Promise<void>;
}
