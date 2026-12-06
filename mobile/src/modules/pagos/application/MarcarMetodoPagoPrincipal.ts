// Archivo: mobile/src/modules/pagos/application/MarcarMetodoPagoPrincipal.ts
// ¿Para qué sirve? Expone el cambio del medio de pago principal.
// ¿Qué hace? Solicita al backend marcar el método elegido como principal para la finalidad indicada.

import type { PaymentMethod } from '../domain/PaymentMethod';
import type { PaymentRepository } from '../domain/PaymentRepository';

/** Coordina la selección del medio de pago principal. */
export class SetPrimaryPaymentMethodUseCase {
  constructor(private readonly repo: PaymentRepository) {}

  /** Delega el cambio de método principal al repositorio. */
  ejecutar(id: string, finalidad: 'pago' | 'cobro' = 'pago'): Promise<PaymentMethod[]> {
    return this.repo.marcarPrincipal(id, finalidad);
  }
}
