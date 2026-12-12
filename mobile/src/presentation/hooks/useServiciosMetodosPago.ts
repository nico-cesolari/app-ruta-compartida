// Archivo: mobile/src/presentation/hooks/useServiciosMetodosPago.ts
import { useMemo } from 'react';
import { container } from '../../di/container';
import type { NuevoMetodoPago } from '../../modules/pagos';

/** Adaptadores de alta, consulta y administración de métodos de pago. */
export function useServiciosMetodosPago() {
  return useMemo(() => ({
    obtener: (tipoFinalidad: 'pago' | 'cobro') => container.getPaymentMethods.ejecutar(tipoFinalidad),
    agregar: (nuevo: NuevoMetodoPago, tipoFinalidad: 'pago' | 'cobro') => container.addPaymentMethod.ejecutar(nuevo, tipoFinalidad),
    marcarPrincipal: (id: string, tipoFinalidad: 'pago' | 'cobro') => container.setPrimaryPaymentMethod.ejecutar(id, tipoFinalidad),
    eliminar: (id: string, tipoFinalidad: 'pago' | 'cobro') => container.removePaymentMethod.ejecutar(id, tipoFinalidad),
    estadoConexionMercadoPago: () => container.viajesApi.estadoConexionMercadoPago(),
    iniciarConexionMercadoPago: () => container.viajesApi.iniciarConexionMercadoPago(),
    desconectarMercadoPago: () => container.viajesApi.desconectarMercadoPago(),
    listarMovimientosPago: () => container.viajesApi.listarMovimientosPago(),
    obtenerComprobantePago: (id: string) => container.viajesApi.obtenerComprobantePago(id),
    obtenerEstadoPagoQr: (id: string) => container.viajesApi.obtenerEstadoPagoQr(id),
  }), []);
}
