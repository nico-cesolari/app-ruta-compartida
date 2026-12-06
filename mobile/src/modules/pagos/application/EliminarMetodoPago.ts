// Archivo: mobile/src/modules/pagos/application/EliminarMetodoPago.ts
// ¿Para qué sirve? Expone la eliminación de un medio de pago o cobro.
// ¿Qué hace? Solicita al backend eliminar el método asociado al usuario y la finalidad indicada.

import type { PaymentMethod } from '../domain/PaymentMethod';
import type { PaymentRepository } from '../domain/PaymentRepository';

/** Coordina la eliminación de un medio de pago guardado. */
export class RemovePaymentMethodUseCase {
  constructor(private readonly repo: PaymentRepository) {}

  /** Delega la eliminación del método al repositorio. */
  ejecutar(id: string, finalidad: 'pago' | 'cobro' = 'pago'): Promise<PaymentMethod[]> {
    return this.repo.eliminarMetodoPago(id, finalidad);
  }
}
