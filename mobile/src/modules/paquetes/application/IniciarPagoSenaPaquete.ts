// Archivo: mobile/src/modules/paquetes/application/IniciarPagoSenaPaquete.ts
// ¿Para qué sirve? Expone el inicio del checkout de la seña de un paquete.
// ¿Qué hace? Solicita al backend crear el checkout y devuelve el enlace de pago generado.

import type { PackageRepository } from '../domain/PackageRepository';
import type { CheckoutSenaPaquete } from '../domain/PackageRequest';

/** Coordina el inicio del pago de la seña de seguridad. */
export class IniciarPagoSenaPaqueteUseCase {
  constructor(private readonly paquetes: PackageRepository) {}

  /** Solicita al backend el checkout correspondiente al paquete. */
  ejecutar(paqueteId: string): Promise<CheckoutSenaPaquete> {
    return this.paquetes.iniciarPagoSena(paqueteId);
  }
}
