// Archivo: mobile/src/modules/pagos/application/ObtenerMetodosPago.ts
// ¿Para qué sirve? Expone la consulta de medios de pago y cobro.
// ¿Qué hace? Recupera del backend los métodos asociados al usuario para la finalidad solicitada.

import type { PaymentMethod } from '../domain/PaymentMethod';
import type { PaymentRepository } from '../domain/PaymentRepository';

/** Coordina la consulta de medios de pago guardados. */
export class GetPaymentMethodsUseCase {
  constructor(private readonly repo: PaymentRepository) {}

  /** Delega la consulta de medios de pago al repositorio. */
  ejecutar(finalidad: 'pago' | 'cobro' = 'pago'): Promise<PaymentMethod[]> {
    return this.repo.obtenerMetodosPago(finalidad);
  }
}
