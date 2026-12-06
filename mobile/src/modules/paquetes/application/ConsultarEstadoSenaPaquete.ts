// Archivo: mobile/src/modules/paquetes/application/ConsultarEstadoSenaPaquete.ts
// ¿Para qué sirve? Expone la consulta del estado de pago de la seña.
// ¿Qué hace? Solicita al backend verificar el estado con el proveedor de pagos y devuelve el resultado confirmado.

import type { PackageRepository } from '../domain/PackageRepository';
import type { EstadoSenaPaquete } from '../domain/PackageRequest';

/** Coordina la consulta del estado de la seña de seguridad. */
export class ConsultarEstadoSenaPaqueteUseCase {
  constructor(private readonly paquetes: PackageRepository) {}

  /** Delega la verificación del pago al backend. */
  ejecutar(paqueteId: string): Promise<EstadoSenaPaquete> {
    return this.paquetes.consultarEstadoSena(paqueteId);
  }
}
