// Archivo: mobile/src/modules/amigos/application/ObtenerSolicitudesAmistad.ts
import type { AmigosRepository } from '../domain/AmigosRepository';
import type { SolicitudAmistad } from '../domain/Amistad';

export class ObtenerSolicitudesAmistadUseCase {
  constructor(private readonly repositorio: AmigosRepository) {}

  ejecutar(): Promise<SolicitudAmistad[]> {
    return this.repositorio.listarSolicitudes();
  }
}
