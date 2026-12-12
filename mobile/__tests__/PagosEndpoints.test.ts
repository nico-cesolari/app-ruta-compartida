// Archivo: mobile/__tests__/PagosEndpoints.test.ts
import { crearPagosEndpoints } from '../src/data/datasources/viajesApi/endpoints/PagosEndpoints';
import type { AuthorizedApi } from '../src/data/datasources/AuthorizedApi';

describe('PagosEndpoints', () => {
  it('consulta las confirmaciones persistidas del libro de cobros del viaje', async () => {
    const get = jest.fn().mockResolvedValue({
      viaje_id: 'viaje-1',
      confirmaciones: [{
        id: 'cobro-1',
        solicitud_id: 'solicitud-1',
        pasajero_id: 'pasajero-1',
        asiento_numero: 2,
        importe: 1500,
        moneda_codigo: 'ARS',
        moneda_simbolo: '$',
        moneda_decimales: 2,
        confirmado_en: '2026-11-27T12:00:00-03:00',
      }],
    });
    const api = { get } as unknown as AuthorizedApi;
    const pagos = crearPagosEndpoints(api);

    await expect(pagos.obtenerCobrosViaje('viaje/1')).resolves.toMatchObject({
      viaje_id: 'viaje-1',
      confirmaciones: [{
        solicitud_id: 'solicitud-1',
        asiento_numero: 2,
        importe: 1500,
        moneda_codigo: 'ARS',
      }],
    });
    expect(get).toHaveBeenCalledWith('/viajes/viaje%2F1/cobros');
  });

  it('consulta los estados de QR por viaje sin alterar el identificador', async () => {
    const get = jest.fn().mockResolvedValue({
      viaje_id: 'viaje-1',
      pagos: [{
        id: 'qr-1',
        solicitud_id: 'solicitud-1',
        pasajero_id: 'pasajero-1',
        asiento_numero: 1,
        importe_centavos: 250000,
        moneda_codigo: 'ARS',
        estado: 'pendiente',
        creado_en: '2026-12-02T12:00:00Z',
      }],
    });
    const api = { get } as unknown as AuthorizedApi;
    const pagos = crearPagosEndpoints(api);

    await expect(pagos.listarPagosQrViaje('viaje/1')).resolves.toMatchObject({
      viaje_id: 'viaje-1',
      pagos: [{
        solicitud_id: 'solicitud-1',
        asiento_numero: 1,
        estado: 'pendiente',
      }],
    });
    expect(get).toHaveBeenCalledWith('/viajes/viaje%2F1/pagos-qr');
  });

});

  it('consulta los estados de QR por viaje sin alterar el identificador', async () => {
    const get = jest.fn().mockResolvedValue({
      viaje_id: 'viaje-1',
      pagos: [{
        id: 'qr-1',
        solicitud_id: 'solicitud-1',
        pasajero_id: 'pasajero-1',
        asiento_numero: 1,
        importe_centavos: 250000,
        moneda_codigo: 'ARS',
        estado: 'pendiente',
        creado_en: '2026-12-02T12:00:00Z',
      }],
    });
    const api = { get } as unknown as AuthorizedApi;
    const pagos = crearPagosEndpoints(api);

    await expect(pagos.listarPagosQrViaje('viaje/1')).resolves.toMatchObject({
      viaje_id: 'viaje-1',
      pagos: [{
        solicitud_id: 'solicitud-1',
        asiento_numero: 1,
        estado: 'pendiente',
      }],
    });
    expect(get).toHaveBeenCalledWith('/viajes/viaje%2F1/pagos-qr');
  });
