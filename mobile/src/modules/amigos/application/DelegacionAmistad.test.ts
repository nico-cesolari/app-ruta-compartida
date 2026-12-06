// Archivo: mobile/src/modules/amigos/application/DelegacionAmistad.test.ts
// ¿Para qué sirve? Comprueba que las respuestas a invitaciones y solicitudes de amistad deleguen sus reglas al backend.
// ¿Qué hace? Verifica que los identificadores se transmitan sin validaciones ni normalizaciones locales.

import { ResolverInvitacionAmistadUseCase } from './ResolverInvitacionAmistad';
import { ResolverSolicitudAmistadUseCase } from './ResolverSolicitudAmistad';
import type { AmigosRepository } from '../domain/AmigosRepository';

describe('delegación de operaciones de amistad', () => {
  it('delega la aceptación y el rechazo de invitaciones', async () => {
    const aceptarInvitacion = jest.fn().mockResolvedValue({ ok: true });
    const rechazarInvitacion = jest.fn().mockResolvedValue(undefined);
    const caso = new ResolverInvitacionAmistadUseCase({
      aceptarInvitacion,
      rechazarInvitacion,
    } as unknown as AmigosRepository);
    const codigo = '';

    await caso.aceptar(codigo);
    await caso.rechazar(codigo);

    expect(aceptarInvitacion).toHaveBeenCalledWith(codigo);
    expect(rechazarInvitacion).toHaveBeenCalledWith(codigo);
  });

  it('delega la aceptación y el rechazo de solicitudes recibidas', async () => {
    const aceptarSolicitud = jest.fn().mockResolvedValue(undefined);
    const rechazarSolicitud = jest.fn().mockResolvedValue(undefined);
    const caso = new ResolverSolicitudAmistadUseCase({
      aceptarSolicitud,
      rechazarSolicitud,
    } as unknown as AmigosRepository);
    const id = '';

    await caso.aceptar(id);
    await caso.rechazar(id);

    expect(aceptarSolicitud).toHaveBeenCalledWith(id);
    expect(rechazarSolicitud).toHaveBeenCalledWith(id);
  });
});
