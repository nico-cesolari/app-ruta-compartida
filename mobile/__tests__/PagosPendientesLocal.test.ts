// Archivo: mobile/__tests__/PagosPendientesLocal.test.ts
import {
  agregarPagoPendiente,
  leerPagosPendientes,
  quitarPagoPendiente,
} from '../src/presentation/utils/PagosPendientesLocal';

describe('conciliación local de pagos', () => {
  it('recupera IDs después de cerrar y volver a abrir la app', () => {
    const ids = agregarPagoPendiente(['paquete-1'], 'paquete-2');
    expect(leerPagosPendientes(JSON.stringify(ids))).toEqual(['paquete-1', 'paquete-2']);
  });

  it('migra el formato anterior de un solo ID', () => {
    expect(leerPagosPendientes('paquete-antiguo')).toEqual(['paquete-antiguo']);
  });

  it('mantiene un pago pendiente cuando no se pudo confirmar y permite quitar solo el abonado', () => {
    const ids = ['paquete-1', 'paquete-2'];
    expect(quitarPagoPendiente(ids, 'paquete-1')).toEqual(['paquete-2']);
  });

  it('ignora datos corruptos, IDs vacíos y limita el historial local', () => {
    expect(leerPagosPendientes('{')).toEqual([]);
    expect(agregarPagoPendiente([], ' '.repeat(4))).toEqual([]);
    const ids = Array.from({ length: 25 }, (_, i) => `paquete-${i}`);
    expect(leerPagosPendientes(JSON.stringify(ids))).toHaveLength(20);
  });
});
