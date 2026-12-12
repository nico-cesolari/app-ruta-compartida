// Archivo: mobile/src/modules/pagos/domain/PaymentRepository.ts
import type { NuevoMetodoPago, PaymentMethod } from './PaymentMethod';

export interface PaymentRepository {
  obtenerMetodosPago(finalidad?: 'pago' | 'cobro'): Promise<PaymentMethod[]>;
  agregarMetodoPago(nuevo: NuevoMetodoPago, finalidad?: 'pago' | 'cobro'): Promise<PaymentMethod[]>;
  marcarPrincipal(id: string, finalidad?: 'pago' | 'cobro'): Promise<PaymentMethod[]>;
  eliminarMetodoPago(id: string, finalidad?: 'pago' | 'cobro'): Promise<PaymentMethod[]>;
}
