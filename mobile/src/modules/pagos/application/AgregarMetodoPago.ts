// Archivo: mobile/src/modules/pagos/application/AgregarMetodoPago.ts
// ¿Para qué sirve? Expone el alta de un medio de pago o cobro.
// ¿Qué hace? Envía los datos al backend, que valida permisos y condiciones según la finalidad.

import type { NuevoMetodoPago, PaymentMethod } from '../domain/PaymentMethod';
import type { PaymentRepository } from '../domain/PaymentRepository';

/** Coordina el registro de un nuevo medio de pago. */
export class AddPaymentMethodUseCase {
  constructor(private readonly repo: PaymentRepository) {}

  /** Delega el alta del medio de pago al repositorio. */
  ejecutar(nuevo: NuevoMetodoPago, finalidad: 'pago' | 'cobro' = 'pago'): Promise<PaymentMethod[]> {
    return this.repo.agregarMetodoPago(nuevo, finalidad);
  }
}
