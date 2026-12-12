// Archivo: mobile/src/modules/amigos/data/AmigosRepositoryHttp.ts
import type { AuthorizedApi } from '../../../data/datasources/AuthorizedApi';
import type { AmigosRepository } from '../domain/AmigosRepository';
import type {
  Amigo,
  InvitacionAmistad,
  ResultadoAceptarInvitacion,
  SolicitudAmistad,
  VistaInvitacionAmistad,
} from '../domain/Amistad';

interface AmigoHttp {
  google_id: string;
  nombre?: string | null;
  email: string;
  foto?: string | null;
  amistad_desde?: string;
  conversacion_id?: string | null;
  ultimo_mensaje?: string | null;
  no_leidos?: number;
}

interface SolicitudAmistadHttp {
  id: string;
  usuario_id: string;
  nombre?: string | null;
  email: string;
  foto?: string | null;
  creado: string;
  direccion: 'recibida' | 'enviada';
}

interface InvitacionHttp {
  codigo: string;
  url: string;
  expira: string;
  mensaje: string;
}

interface VistaInvitacionHttp {
  codigo: string;
  nombre_invitador: string;
  foto_invitador?: string | null;
  expira: string;
  estado: 'pendiente' | 'aceptada' | 'rechazada' | 'vencida';
  mensaje: string;
}

export class AmigosRepositoryHttp implements AmigosRepository {
  constructor(private readonly api: AuthorizedApi) {}

  async listarAmigos(): Promise<Amigo[]> {
    const respuesta = await this.api.get<{ amigos: AmigoHttp[] }>('/amigos');
    return respuesta.amigos.map(amigo => ({
      id: amigo.google_id,
      nombre: amigo.nombre,
      email: amigo.email,
      foto: amigo.foto,
      amistadDesde: amigo.amistad_desde,
      conversacionId: amigo.conversacion_id,
      ultimoMensaje: amigo.ultimo_mensaje,
      mensajesNoLeidos: amigo.no_leidos ?? 0,
    }));
  }

  async listarSolicitudes(): Promise<SolicitudAmistad[]> {
    const respuesta = await this.api.get<{ solicitudes: SolicitudAmistadHttp[] }>('/amigos/solicitudes');
    return respuesta.solicitudes.map(solicitud => ({
      id: solicitud.id,
      usuarioId: solicitud.usuario_id,
      nombre: solicitud.nombre,
      email: solicitud.email,
      foto: solicitud.foto,
      creada: solicitud.creado,
      direccion: solicitud.direccion,
    }));
  }

  async obtenerInvitacion(codigo: string): Promise<VistaInvitacionAmistad> {
    const invitacion = await this.api.get<VistaInvitacionHttp>(
      `/amigos/invitaciones/${encodeURIComponent(codigo)}`,
    );
    return {
      codigo: invitacion.codigo,
      nombreInvitador: invitacion.nombre_invitador,
      fotoInvitador: invitacion.foto_invitador,
      expira: invitacion.expira,
      estado: invitacion.estado,
      mensaje: invitacion.mensaje,
    };
  }

  async crearInvitacion(): Promise<InvitacionAmistad> {
    return this.api.post<InvitacionHttp>('/amigos/invitaciones', {});
  }

  async aceptarInvitacion(codigo: string): Promise<ResultadoAceptarInvitacion> {
    const resultado = await this.api.post<{
      ok: boolean;
      amigo_id: string;
      conversacion_id: string;
    }>('/amigos/aceptar-invitacion', { codigo });
    return {
      amigoId: resultado.amigo_id,
      conversacionId: resultado.conversacion_id,
    };
  }

  async rechazarInvitacion(codigo: string): Promise<void> {
    await this.api.post('/amigos/rechazar-invitacion', { codigo });
  }

  async aceptarSolicitud(id: string): Promise<void> {
    await this.api.post(`/amigos/solicitudes/${encodeURIComponent(id)}/aceptar`, {});
  }

  async rechazarSolicitud(id: string): Promise<void> {
    await this.api.post(`/amigos/solicitudes/${encodeURIComponent(id)}/rechazar`, {});
  }
}
