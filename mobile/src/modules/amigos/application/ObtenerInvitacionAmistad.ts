// Archivo: mobile/src/modules/amigos/application/ObtenerInvitacionAmistad.ts
import type { AmigosRepository } from '../domain/AmigosRepository';
import type { VistaInvitacionAmistad } from '../domain/Amistad';

export class ObtenerInvitacionAmistadUseCase {
  constructor(private readonly repositorio: AmigosRepository) {}

  ejecutar(codigo: string): Promise<VistaInvitacionAmistad> {
    const codigoNormalizado = codigo.trim();
    if (!codigoNormalizado) throw new Error('El código de invitación es obligatorio.');
    return this.repositorio.obtenerInvitacion(codigoNormalizado);
  }
}
