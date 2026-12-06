// Archivo: mobile/src/modules/paquetes/application/SolicitarPaquete.ts
// ¿Para qué sirve? Expone la creación de una solicitud de envío.
// ¿Qué hace? Envía los datos al repositorio para que el backend valide el viaje, la elegibilidad y las condiciones del paquete.

import type { NuevoPaquete, PackageRequest } from '../domain/PackageRequest';
import type { PackageRepository } from '../domain/PackageRepository';

/** Coordina el envío de una nueva solicitud de paquete. */
export class RequestPackageUseCase {
  constructor(private readonly paquetes: PackageRepository) {}

  /** Delega la creación de la solicitud al backend. */
  ejecutar(datos: NuevoPaquete): Promise<PackageRequest> {
    return this.paquetes.solicitar(datos);
  }
}
