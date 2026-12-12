// Archivo: mobile/src/data/datasources/viajesApi/endpoints/PagosEndpoints.ts
import type { AuthorizedApi } from '../../AuthorizedApi';
import type * as DTO from '../dto';

/** Endpoints de conciliación de viajes y cobros mediante QR. */
export function crearPagosEndpoints(api: AuthorizedApi) {
  return {
    obtenerCobrosViaje(viajeId: string): Promise<DTO.RespuestaCobrosViajeDto> {
      return api.get<DTO.RespuestaCobrosViajeDto>(`/viajes/${encodeURIComponent(viajeId)}/cobros`);
    },

    generarQrCobroViaje(viajeId: string): Promise<DTO.ResultadoQrCobro> {
      return api.post(`/viajes/${encodeURIComponent(viajeId)}/qr-cobro`, {});
    },

    confirmarPagoPasajero(viajeId: string, pasajeroId: string): Promise<DTO.ResultadoConfirmacionCobro> {
      return api.post(
        `/viajes/${encodeURIComponent(viajeId)}/cobros/${encodeURIComponent(pasajeroId)}/confirmar`,
        {},
      );
    },

    estadoConexionMercadoPago(): Promise<DTO.CuentaMercadoPagoDto> {
      return api.get<DTO.CuentaMercadoPagoDto>('/me/pagos/mercadopago');
    },

    iniciarConexionMercadoPago(): Promise<DTO.InicioConexionMercadoPagoDto> {
      return api.post('/me/pagos/mercadopago/oauth/iniciar', {});
    },

    desconectarMercadoPago(): Promise<{ connected: boolean }> {
      return api.delete('/me/pagos/mercadopago');
    },

    crearQrCobroPasajero(viajeId: string, pasajeroId: string): Promise<DTO.ResultadoQrPago> {
      return api.post(
        `/viajes/${encodeURIComponent(viajeId)}/cobros/${encodeURIComponent(pasajeroId)}/qr`,
        {},
      );
    },

    obtenerEstadoPagoQr(pagoId: string): Promise<DTO.ResultadoEstadoPagoQr> {
      return api.get<DTO.ResultadoEstadoPagoQr>(
        `/me/pagos/qr/${encodeURIComponent(pagoId)}`,
      );
    },

    obtenerComprobantePago(comprobanteId: string): Promise<DTO.ComprobantePagoDto> {
      return api.get<DTO.ComprobantePagoDto>(
        `/me/pagos/comprobantes/${encodeURIComponent(comprobanteId)}`,
      );
    },

    listarMovimientosPago(): Promise<DTO.RespuestaMovimientosPagoDto> {
      return api.get<DTO.RespuestaMovimientosPagoDto>('/me/pagos/movimientos');
    },

    listarPagosQrViaje(viajeId: string): Promise<DTO.RespuestaPagosQrViajeDto> {
      return api.get<DTO.RespuestaPagosQrViajeDto>(
        `/viajes/${encodeURIComponent(viajeId)}/pagos-qr`,
      );
    },
  };
}
