// Archivo: mobile/src/modules/pagos/domain/PaymentMethod.ts
// ¿Para qué sirve? Define los datos y tipos de los medios de pago guardados.
// ¿Qué hace? Expone contratos tipados para representar y crear medios de pago sin incluir datos sensibles de tarjeta.

export type TipoPago = 'tarjeta' | 'mercadopago' | 'transferencia' | 'efectivo';

export interface PaymentMethod {
  id: string;
  tipo: TipoPago;
  /** Titular de la tarjeta, alias de la cuenta o texto descriptivo. */
  titular: string;
  /** Últimos 4 dígitos (solo tiene sentido en tarjetas). */
  ultimos4: string;
  /** Marca de la tarjeta (Visa, Mastercard...). */
  marca?: string;
  /** Referencia externa (por ejemplo, enlace de cobro de Mercado Pago). */
  referencia?: string;
  /** Método preferido para pagar. */
  principal: boolean;
}

export interface NuevoMetodoPago {
  tipo: TipoPago;
  titular: string;
  ultimos4?: string;
  marca?: string;
  referencia?: string;
}
