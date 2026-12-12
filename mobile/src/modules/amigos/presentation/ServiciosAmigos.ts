// Archivo: mobile/src/modules/amigos/presentation/ServiciosAmigos.ts
import type {
  Amigo,
  InvitacionAmistad,
  ResultadoAceptarInvitacion,
  SolicitudAmistad,
  VistaInvitacionAmistad,
} from '../domain/Amistad';

export interface ServiciosAmigos {
  obtenerAmigos(): Promise<Amigo[]>;
  obtenerSolicitudes(): Promise<SolicitudAmistad[]>;
  obtenerVistaInvitacion(codigo: string): Promise<VistaInvitacionAmistad>;
  crearInvitacion(): Promise<InvitacionAmistad>;
  aceptarInvitacion(codigo: string): Promise<ResultadoAceptarInvitacion>;
  rechazarInvitacion(codigo: string): Promise<void>;
  aceptarSolicitud(id: string): Promise<void>;
  rechazarSolicitud(id: string): Promise<void>;
}
