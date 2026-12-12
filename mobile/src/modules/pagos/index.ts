// Archivo: mobile/src/modules/pagos/index.ts
export type { PaymentMethod, NuevoMetodoPago, TipoPago } from './domain/PaymentMethod';
export type { PaymentRepository } from './domain/PaymentRepository';
export {
  analizarTarjeta,
  formatearNumeroTarjeta,
} from './domain/validarTarjeta';
export type { AnalisisTarjeta } from './domain/validarTarjeta';
export { GetPaymentMethodsUseCase } from './application/ObtenerMetodosPago';
export { AddPaymentMethodUseCase } from './application/AgregarMetodoPago';
export { RemovePaymentMethodUseCase } from './application/EliminarMetodoPago';
export { SetPrimaryPaymentMethodUseCase } from './application/MarcarMetodoPagoPrincipal';
export { useMetodosPago } from './presentation/useMetodosPago';
export type { ServiciosMetodosPago } from './presentation/useMetodosPago';

/** Adaptador HTTP del módulo para la raíz de composición. */
export { PaymentRepositoryImpl } from './data/PaymentRepositoryImpl';
