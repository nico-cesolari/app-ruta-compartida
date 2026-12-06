// Archivo: mobile/src/modules/paquetes/application/ObtenerConfiguracionPaquetes.ts
// ¿Para qué sirve? Expone la consulta de condiciones para solicitar un envío.
// ¿Qué hace? Obtiene del backend los importes y requisitos vigentes de paquetes.

import type { PackageRepository } from '../domain/PackageRepository';
import type { ConfiguracionPaquetes } from '../domain/PackageRequest';

/** Obtiene los importes y condiciones vigentes para solicitar un envío. */
export class ObtenerConfiguracionPaquetesUseCase {
  constructor(private readonly paquetes: PackageRepository) {}

  /** Delega la consulta de configuración al repositorio. */
  ejecutar(): Promise<ConfiguracionPaquetes> {
    return this.paquetes.obtenerConfiguracion();
  }
}
