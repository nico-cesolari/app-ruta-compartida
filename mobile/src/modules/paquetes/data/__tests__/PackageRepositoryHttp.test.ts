// Archivo: mobile/src/modules/paquetes/data/__tests__/PackageRepositoryHttp.test.ts
// ¿Para qué sirve? Verifica el contrato HTTP y el mapeo de monedas de paquetes.
// ¿Qué hace? Comprueba configuración, historial monetario, checkout y estado de la seña.

import { PackageRepositoryHttp } from '../PackageRepositoryHttp';
import type { AuthorizedApi } from '../../../../data/datasources/AuthorizedApi';

describe('PackageRepositoryHttp', () => {
  it('mapea configuración, peso máximo y precisión de la seña', async () => {
    const get = jest.fn().mockResolvedValue({
      sena_seguridad: 1200,
      moneda: 'ARS',
      moneda_codigo: 'ARS',
      moneda_simbolo: '$',
      moneda_decimales: 2,
      requiere_pago_previo: true,
      peso_maximo_kg: 50,
    });
    const repositorio = new PackageRepositoryHttp({ get } as unknown as AuthorizedApi);

    await expect(repositorio.obtenerConfiguracion()).resolves.toEqual({
      senaSeguridad: 1200,
      moneda: 'ARS',
      monedaCodigo: 'ARS',
      monedaSimbolo: '$',
      monedaDecimales: 2,
      requierePagoPrevio: true,
      pesoMaximoKg: 50,
    });
    expect(get).toHaveBeenCalledWith('/paquetes/configuracion');
  });

  it('mapea páginas de paquetes y codifica el cursor en la URL', async () => {
    const cursor = 'eyJjcmVhZG8iOjEwMCwiaWQiOiJwYXEtMSJ9+/';
    const get = jest.fn().mockResolvedValue({
      paquetes: [{
        id: 'paquete-2',
        viaje_id: 'viaje-1',
        viaje_resumen: 'Leones → Córdoba',
        descripcion: 'Caja',
        tamano: 'chico',
        peso_kg: 2,
        destinatario: 'Ana',
        telefono_dest: '3510000000',
        estado: 'pendiente',
        creado: 1760000000,
        sena_seguridad: 1200,
        estado_pago_sena: 'pendiente',
        metodo_pago_sena: 'mercadopago',
      }],
      siguiente_cursor: 'cursor-futuro',
    });
    const repositorio = new PackageRepositoryHttp({ get } as unknown as AuthorizedApi);

    await expect(repositorio.obtenerMiosPagina(cursor, 45)).resolves.toMatchObject({
      paquetes: [expect.objectContaining({ id: 'paquete-2', viajeId: 'viaje-1' })],
      siguienteCursor: 'cursor-futuro',
    });
    const url = get.mock.calls[0][0] as string;
    expect(url).toContain('/paquetes/pagina?');
    expect(url).toContain('limite=45');
    expect(url).toContain('cursor=');
    expect(decodeURIComponent(url)).toContain(cursor);
  });

  it('usa la ruta paginada separada para los paquetes recibidos', async () => {
    const get = jest.fn().mockResolvedValue({ paquetes: [], siguiente_cursor: null });
    const repositorio = new PackageRepositoryHttp({ get } as unknown as AuthorizedApi);

    await expect(repositorio.obtenerRecibidosPagina(null, 30)).resolves.toEqual({
      paquetes: [],
      siguienteCursor: null,
    });
    expect(get).toHaveBeenCalledWith('/paquetes/recibidos/pagina?limite=30');
  });

  it('cancela un solo paquete sin pedir de nuevo la lista completa', async () => {
    const post = jest.fn().mockResolvedValue({
      id: 'paquete-1',
      viaje_id: 'viaje-1',
      viaje_resumen: 'Leones → Córdoba',
      descripcion: 'Caja',
      tamano: 'chico',
      peso_kg: 2,
      destinatario: 'Ana',
      telefono_dest: '3510000000',
      estado: 'cancelado',
      creado: 1760000000,
      sena_seguridad: 1000,
      estado_pago_sena: 'pendiente',
      metodo_pago_sena: 'mercadopago',
    });
    const repositorio = new PackageRepositoryHttp({ post } as unknown as AuthorizedApi);

    await expect(repositorio.cancelarIndividual('paquete-1')).resolves.toMatchObject({
      id: 'paquete-1',
      estado: 'cancelado',
    });
    expect(post).toHaveBeenCalledWith('/paquetes/paquete-1/cancelar-individual');
  });

  it('actualiza un solo envío recibido con el endpoint optimizado', async () => {
    const post = jest.fn().mockResolvedValue({
      id: 'paquete-1',
      viaje_id: 'viaje-1',
      viaje_resumen: 'Leones → Córdoba',
      descripcion: 'Caja',
      tamano: 'chico',
      peso_kg: 2,
      destinatario: 'Ana',
      telefono_dest: '3510000000',
      estado: 'aceptado',
      creado: 1760000000,
      sena_seguridad: 1000,
      estado_pago_sena: 'pagada',
      metodo_pago_sena: 'mercadopago',
    });
    const repositorio = new PackageRepositoryHttp({ post } as unknown as AuthorizedApi);

    await expect(
      repositorio.actualizarEstadoRecibidoIndividual('paquete-1', 'aceptado'),
    ).resolves.toMatchObject({ id: 'paquete-1', estado: 'aceptado' });
    expect(post).toHaveBeenCalledWith(
      '/paquetes/paquete-1/estado-individual',
      { estado: 'aceptado' },
    );
  });

  it('conserva la moneda histórica de los paquetes recibidos', async () => {
    const get = jest.fn().mockResolvedValue([
      {
        id: 'paquete-1',
        viaje_id: 'viaje-1',
        viaje_resumen: 'Leones → Córdoba',
        descripcion: 'Caja',
        tamano: 'chico',
        peso_kg: 2,
        destinatario: 'Ana',
        telefono_dest: '3510000000',
        estado: 'pendiente',
        creado: 1760000000,
        sena_seguridad: 1500,
        moneda_codigo: 'TST',
        moneda_simbolo: 'T$',
        moneda_decimales: 0,
        estado_pago_sena: 'pagada',
        metodo_pago_sena: 'mercadopago',
      },
    ]);
    const repositorio = new PackageRepositoryHttp({ get } as unknown as AuthorizedApi);

    await expect(repositorio.obtenerMios()).resolves.toEqual([
      expect.objectContaining({
        id: 'paquete-1',
        senaSeguridad: 1500,
        monedaCodigo: 'TST',
        monedaSimbolo: 'T$',
        monedaDecimales: 0,
      }),
    ]);
  });

  it('conserva el código y la precisión que devuelve el checkout de la seña', async () => {
    const post = jest.fn().mockResolvedValue({
      preference_id: 'pref-1',
      init_point: 'https://mp.test/pay',
      sena_seguridad: 1500,
      moneda: 'TST',
      moneda_codigo: 'TST',
      moneda_simbolo: 'T$',
      moneda_decimales: 0,
    });
    const repositorio = new PackageRepositoryHttp({ post } as unknown as AuthorizedApi);

    await expect(repositorio.iniciarPagoSena('paquete-1')).resolves.toEqual({
      preferenceId: 'pref-1',
      initPoint: 'https://mp.test/pay',
      sandboxInitPoint: undefined,
      senaSeguridad: 1500,
      moneda: 'TST',
      monedaCodigo: 'TST',
      monedaSimbolo: 'T$',
      monedaDecimales: 0,
    });
  });

  it('conserva la moneda histórica consultada en el estado de la seña', async () => {
    const get = jest.fn().mockResolvedValue({
      paquete_id: 'paquete-1',
      estado: 'pendiente',
      estado_pago_sena: 'pagada',
      sena_seguridad: 1500,
      moneda_codigo: 'TST',
      moneda_simbolo: 'T$',
      moneda_decimales: 0,
      metodo_pago_sena: 'mercadopago',
      sena_pagada_en: null,
    });
    const repositorio = new PackageRepositoryHttp({ get } as unknown as AuthorizedApi);

    await expect(repositorio.consultarEstadoSena('paquete-1')).resolves.toEqual({
      paqueteId: 'paquete-1',
      estado: 'pendiente',
      estadoPagoSena: 'pagada',
      senaSeguridad: 1500,
      monedaCodigo: 'TST',
      monedaSimbolo: 'T$',
      monedaDecimales: 0,
      metodoPagoSena: 'mercadopago',
      senaPagadaEn: null,
    });
  });
});
