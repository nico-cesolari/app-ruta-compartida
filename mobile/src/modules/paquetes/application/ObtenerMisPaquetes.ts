// Archivo: mobile/src/modules/paquetes/application/ObtenerMisPaquetes.ts
// ¿Para qué sirve? Expone la consulta de solicitudes de envío del usuario.
// ¿Qué hace? Recupera del backend los paquetes asociados a la sesión autenticada.

import type { PackageRequest, PaginaPaquetes } from '../domain/PackageRequest';
import type { PackageRepository } from '../domain/PackageRepository';

/** Recupera las solicitudes de envío pertenecientes al usuario autenticado. */
export class GetMyPackagesUseCase {
  constructor(private readonly paquetes: PackageRepository) {}

  /** Delega la consulta de paquetes propios al repositorio. */
  ejecutar(): Promise<PackageRequest[]> {
    return this.paquetes.obtenerMios();
  }

  /** Recupera una página acotada del historial propio. */
  ejecutarPagina(cursor?: string | null, limite = 30): Promise<PaginaPaquetes> {
    if (this.paquetes.obtenerMiosPagina) {
      return this.paquetes.obtenerMiosPagina(cursor, limite);
    }
    return this.paquetes.obtenerMios().then(paquetes => ({
      paquetes,
      siguienteCursor: null,
    }));
  }
}
