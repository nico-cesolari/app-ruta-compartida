// Archivo: mobile/src/modules/paquetes/domain/PackageRequest.ts
// ¿Para qué sirve? Define las entidades y contratos de dominio para solicitudes de paquetes.
// ¿Qué hace? Modela paquetes, estados, checkout y configuración entregada por el backend.

/** Modelos de dominio de solicitudes de paquetes. No dependen del transporte HTTP. */
export type TamanoPaquete = 'chico' | 'mediano' | 'grande';
export type EstadoPaquete = 'pendiente_pago' | 'pendiente' | 'cancelado' | 'aceptado' | 'entregado';
export type MetodoPagoSenaPaquete = 'mercadopago';

export interface PackageRequest {
  id: string;
  viajeId: string;
  /** Texto "Origen → Destino · salida" guardado al momento de pedirlo. */
  viajeResumen: string;
  descripcion: string;
  tamano: TamanoPaquete;
  pesoKg: number;
  destinatario: string;
  telefonoDestinatario: string;
  estado: EstadoPaquete;
  esDemo?: boolean | number;
  /** Segundos desde epoch. */
  creado: number;
  senaSeguridad: number;
  /** Código ISO de moneda informado por el backend. */
  monedaCodigo?: string;
  monedaSimbolo?: string;
  monedaDecimales?: number;
  estadoPagoSena: 'pendiente' | 'pagada' | 'pendiente_verificacion';
  metodoPagoSena: 'mercadopago' | 'transferencia' | 'efectivo';
}

export interface PaginaPaquetes {
  paquetes: PackageRequest[];
  siguienteCursor: string | null;
}

export interface NuevoPaquete {
  viajeId: string;
  viajeResumen: string;
  descripcion: string;
  tamano: TamanoPaquete;
  pesoKg: number;
  destinatario: string;
  telefonoDestinatario: string;
  metodoPagoSena: MetodoPagoSenaPaquete;
}

export interface CheckoutSenaPaquete {
  preferenceId: string;
  initPoint: string;
  sandboxInitPoint?: string | null;
  senaSeguridad: number;
  moneda: string;
  monedaCodigo?: string;
  monedaSimbolo?: string;
  monedaDecimales?: number;
}

export interface EstadoSenaPaquete {
  paqueteId: string;
  estado: string;
  estadoPagoSena: 'pendiente' | 'pagada' | 'pendiente_verificacion';
  senaSeguridad: number;
  monedaCodigo?: string;
  monedaSimbolo?: string;
  monedaDecimales?: number;
  metodoPagoSena: string;
  senaPagadaEn?: string | null;
}

export interface ConfiguracionPaquetes {
  senaSeguridad: number;
  moneda: string;
  monedaCodigo?: string;
  monedaSimbolo?: string;
  monedaDecimales?: number;
  requierePagoPrevio: boolean;
  pesoMaximoKg: number;
}
