// Archivo: mobile/src/modules/amigos/application/ObtenerAmigos.ts
import type { AmigosRepository } from '../domain/AmigosRepository';
import type { Amigo } from '../domain/Amistad';

export class ObtenerAmigosUseCase {
  constructor(private readonly repositorio: AmigosRepository) {}

  async ejecutar(): Promise<Amigo[]> {
    return this.repositorio.listarAmigos();
  }
}
