// Archivo: mobile/src/modules/amigos/application/CrearInvitacionAmistad.ts
import type { AmigosRepository } from '../domain/AmigosRepository';
import type { InvitacionAmistad } from '../domain/Amistad';

export class CrearInvitacionAmistadUseCase {
  constructor(private readonly repositorio: AmigosRepository) {}

  ejecutar(): Promise<InvitacionAmistad> {
    return this.repositorio.crearInvitacion();
  }
}
