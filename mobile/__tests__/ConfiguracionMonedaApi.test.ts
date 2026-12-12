// Archivo: mobile/__tests__/ConfiguracionMonedaApi.test.ts
import type { HttpClient } from '../src/core/http/HttpClient';
import { ConfiguracionMonedaApi } from '../src/data/datasources/ConfiguracionMonedaApi';

describe('ConfiguracionMonedaApi', () => {
  it('consulta los metadatos monetarios desde el endpoint público móvil', async () => {
    const respuesta = {
      codigo: 'ARS',
      nombre: 'Peso argentino',
      simbolo: '$',
      decimales: 2,
    };
    const get = jest.fn().mockResolvedValue(respuesta);
    const http = { get } as unknown as HttpClient;
    const api = new ConfiguracionMonedaApi(http);

    await expect(api.obtener()).resolves.toEqual(respuesta);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('/configuracion/moneda');
  });
});
