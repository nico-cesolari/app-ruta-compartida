// Archivo: mobile/src/modules/amigos/data/AmigosRepositoryHttp.test.ts
import type { AuthorizedApi } from '../../../data/datasources/AuthorizedApi';
import { AmigosRepositoryHttp } from './AmigosRepositoryHttp';

describe('AmigosRepositoryHttp', () => {
  const get = jest.fn();
  const post = jest.fn();
  const api = { get, post } as unknown as AuthorizedApi;

  beforeEach(() => jest.clearAllMocks());

  it('convierte los contactos HTTP al modelo del módulo', async () => {
    get.mockResolvedValueOnce({
      amigos: [{
        google_id: 'usuario-1',
        nombre: 'Ana',
        email: 'ana@example.com',
        foto: null,
        amistad_desde: '2026-10-01',
        conversacion_id: 'chat-1',
        ultimo_mensaje: 'Hola',
        no_leidos: 2,
      }],
    });

    await expect(new AmigosRepositoryHttp(api).listarAmigos()).resolves.toEqual([{
      id: 'usuario-1',
      nombre: 'Ana',
      email: 'ana@example.com',
      foto: null,
      amistadDesde: '2026-10-01',
      conversacionId: 'chat-1',
      ultimoMensaje: 'Hola',
      mensajesNoLeidos: 2,
    }]);
    expect(get).toHaveBeenCalledWith('/amigos');
  });

  it('traduce la respuesta de aceptación al contrato del dominio', async () => {
    post.mockResolvedValueOnce({
      ok: true,
      amigo_id: 'usuario-2',
      conversacion_id: 'chat-2',
    });

    await expect(new AmigosRepositoryHttp(api).aceptarInvitacion('codigo 2')).resolves.toEqual({
      amigoId: 'usuario-2',
      conversacionId: 'chat-2',
    });
    expect(post).toHaveBeenCalledWith('/amigos/aceptar-invitacion', { codigo: 'codigo 2' });
  });

  it('codifica identificadores al resolver solicitudes', async () => {
    post.mockResolvedValueOnce({ ok: true });

    await new AmigosRepositoryHttp(api).aceptarSolicitud('solicitud/1');

    expect(post).toHaveBeenCalledWith('/amigos/solicitudes/solicitud%2F1/aceptar', {});
  });
});
