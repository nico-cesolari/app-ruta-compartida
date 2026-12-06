// Archivo: mobile/src/modules/paquetes/application/CancelarPaquete.ts
// ¿Para qué sirve? Expone la acción de cancelar una solicitud de envío propia.
// ¿Qué hace? Delega la operación al repositorio; el backend comprueba propiedad y estado permitido.

import type { PackageRequest } from '../domain/PackageRequest';
import type { PackageRepository } from '../domain/PackageRepository';

/** Coordina la cancelación de una solicitud de paquete. */
export class CancelPackageUseCase {
  constructor(private readonly paquetes: PackageRepository) {}

  /** Solicita al backend cancelar el paquete identificado. */
  ejecutar(id: string): Promise<PackageRequest[]> {
    return this.paquetes.cancelar(id);
  }

  /** Cancela un paquete y recupera solo el registro actualizado cuando el backend lo admite. */
  async ejecutarIndividual(id: string): Promise<PackageRequest> {
    if (this.paquetes.cancelarIndividual) {
      return this.paquetes.cancelarIndividual(id);
    }
    const paquetes = await this.paquetes.cancelar(id);
    const paquete = paquetes.find(actual => actual.id === id);
    if (!paquete) throw new Error('No se pudo recuperar el paquete cancelado.');
    return paquete;
  }
}
