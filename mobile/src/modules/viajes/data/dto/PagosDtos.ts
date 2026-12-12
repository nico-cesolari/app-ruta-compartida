// Archivo: mobile/src/modules/viajes/data/dto/PagosDtos.ts
// Contratos de pagos asociados a viajes y órdenes QR individuales.
export type EstadoOperacionQr =
  | 'creando'
  | 'pendiente'
  | 'pagado'
  | 'cancelado'
  | 'vencido'
  | 'reintegrado'
  | 'requiere_revision'
  | 'pago_duplicado';

export interface CuentaMercadoPagoDto {
  connected: boolean;
  provider: 'mercadopago';
  merchant_id?: string;
  connected_at?: string;
  token_expires_at?: number;
}

export interface InicioConexionMercadoPagoDto {
  authorization_url: string;
  app_return_url: string;
}

export interface ResultadoQrPago {
  pago_id: string;
  viaje_id: string;
  solicitud_id: string;
  pasajero_id: string;
  asiento_numero: number;
  importe: number;
  moneda_codigo: string;
  moneda_simbolo: string;
  moneda_decimales: number;
  qr_data: string;
  qr_matriz: boolean[][];
  estado: EstadoOperacionQr;
  expira_en: number;
  nota: string;
  comprobante_id?: string | null;
}

export interface ResultadoEstadoPagoQr {
  pago_id: string;
  viaje_id: string;
  solicitud_id: string;
  pasajero_id: string;
  asiento_numero: number;
  estado: EstadoOperacionQr;
  importe: number;
  moneda_codigo: string;
  moneda_simbolo: string;
  moneda_decimales: number;
  expira_en: number;
  pagado_en?: string | null;
  estado_proveedor?: string | null;
  comprobante_id?: string | null;
}

export interface PagoQrViajeDto {
  id: string;
  solicitud_id: string;
  pasajero_id: string;
  asiento_numero: number;
  importe_centavos: number;
  moneda_codigo: string;
  estado: EstadoOperacionQr;
  orden_id?: string | null;
  qr_matriz?: boolean[][] | null;
  expira_en?: number | null;
  creado_en: string;
  pagado_en?: string | null;
  estado_proveedor?: string | null;
}

export interface RespuestaPagosQrViajeDto {
  viaje_id: string;
  pagos: PagoQrViajeDto[];
}

export interface ResultadoQrCobro {
  viaje_id: string;
  link_cobro: string | null;
  qr_svg: string | null;
  qr_matriz?: boolean[][] | null;
  alias_cobro?: string | null;
  tipo_cobro?: 'mercadopago' | 'transferencia' | 'mercadopago_qr_dinamico';
  destino_cobro: string;
  importe: number | null;
  moneda_codigo?: string;
  moneda_simbolo?: string;
  moneda_decimales?: number;
  nota: string;
  estados_pago: Record<string, 'pagado' | 'reintegrado'>;
}

export interface ResultadoConfirmacionCobro {
  ok: boolean;
  pasajero_id: string;
  estado: 'pagado' | 'reintegrado';
  importe: number;
  moneda_codigo?: string;
  moneda_simbolo?: string;
  moneda_decimales?: number;
  confirmado_en: string;
  confirmado_por: string;
  id: string;
  repetido: boolean;
}

export interface ConfirmacionCobroViajeDto {
  estado_pago?: 'pagado' | 'reintegrado' | 'pendiente';
  estado_pago_actualizado_en?: string | null;
  id: string;
  solicitud_id: string;
  pasajero_id: string;
  asiento_numero: number;
  importe: number;
  moneda_codigo: string;
  moneda_simbolo: string;
  moneda_decimales: number;
  confirmado_en: string;
}

export interface RespuestaCobrosViajeDto {
  viaje_id: string;
  confirmaciones: ConfirmacionCobroViajeDto[];
}


export interface MovimientoPagoDto {
  id: string;
  viaje_id: string;
  origen: string;
  destino: string;
  asiento_numero: number;
  importe: number;
  moneda_codigo: string;
  moneda_simbolo: string;
  moneda_decimales: number;
  estado: EstadoOperacionQr | 'pagado' | 'reintegrado';
  metodo: string;
  fecha: string | null;
  comprobante_id?: string | null;
  pago_id?: string | null;
}

export interface ComprobantePagoDto {
  comprobante_id: string;
  pago_id?: string | null;
  estado: 'pagado' | 'reintegrado' | 'pendiente';
  viaje_id: string;
  origen: string;
  destino: string;
  solicitud_id: string;
  pasajero_id: string;
  conductor_id: string;
  asiento_numero: number;
  importe: number;
  moneda_codigo: string;
  moneda_simbolo: string;
  moneda_decimales: number;
  fecha_confirmacion: string | null;
  metodo: string;
  confirmado_por_proveedor: boolean;
  orden_mercadopago_id: string | null;
}

export interface RespuestaMovimientosPagoDto {
  movimientos: MovimientoPagoDto[];
}
