// Archivo: mobile/__tests__/PackageRepositoryHttp.test.ts
import type { AuthorizedApi } from '../src/data/datasources/AuthorizedApi';
import { PackageRepositoryHttp } from '../src/modules/paquetes';

describe('PackageRepositoryHttp', () => {
  it('mapea el checkout y la configuración del backend al dominio', async () => {
    const post = jest.fn().mockResolvedValue({
      preference_id: 'pref-1',
      init_point: 'https://pago.test/checkout',
      sandbox_init_point: 'https://sandbox.test/checkout',
      sena_seguridad: 1500,
      moneda: 'ARS',
    });
    const get = jest.fn().mockResolvedValue({
      sena_seguridad: 1500,
      moneda: 'ARS',
      requiere_pago_previo: true,
    });
    const repo = new PackageRepositoryHttp({ post, get } as unknown as AuthorizedApi);

    await expect(repo.iniciarPagoSena('paquete/1')).resolves.toEqual({
      preferenceId: 'pref-1',
      initPoint: 'https://pago.test/checkout',
      sandboxInitPoint: 'https://sandbox.test/checkout',
      senaSeguridad: 1500,
      moneda: 'ARS',
    });
    expect(post).toHaveBeenCalledWith('/paquetes/paquete%2F1/checkout', {});

    await expect(repo.obtenerConfiguracion()).resolves.toEqual({
      senaSeguridad: 1500,
      moneda: 'ARS',
      requierePagoPrevio: true,
    });
    expect(get).toHaveBeenCalledWith('/paquetes/configuracion');
  });

  it('descarta elementos nulos de las listas de paquetes devueltas por la API', async () => {
    const paquete = {
      id: 'paquete-1',
      viaje_id: 'viaje-1',
      viaje_resumen: 'Córdoba → Rosario',
      descripcion: 'Documentación',
      tamano: 'chico',
      peso_kg: 1,
      destinatario: 'Ana',
      telefono_dest: '3510000000',
      estado: 'pendiente',
      creado: 1794000000,
      sena_seguridad: 1500,
      estado_pago_sena: 'pendiente',
      metodo_pago_sena: 'mercadopago',
    };
    const get = jest.fn().mockResolvedValue([null, paquete]);
    const repo = new PackageRepositoryHttp({ get } as unknown as AuthorizedApi);

    const resultado = await repo.obtenerMios();

    expect(resultado).toHaveLength(1);
    expect(resultado[0]).toMatchObject({ id: 'paquete-1', estado: 'pendiente' });
  });

  it('consulta y normaliza el estado de pago de una seña', async () => {
    const get = jest.fn().mockResolvedValue({
      paquete_id: 'paquete-1',
      estado: 'pendiente',
      estado_pago_sena: 'pagada',
      sena_seguridad: 1500,
      metodo_pago_sena: 'mercadopago',
      sena_pagada_en: '2026-11-01T10:00:00',
    });
    const repo = new PackageRepositoryHttp({ get } as unknown as AuthorizedApi);

    await expect(repo.consultarEstadoSena('paquete-1')).resolves.toEqual({
      paqueteId: 'paquete-1',
      estado: 'pendiente',
      estadoPagoSena: 'pagada',
      senaSeguridad: 1500,
      metodoPagoSena: 'mercadopago',
      senaPagadaEn: '2026-11-01T10:00:00',
    });
    expect(get).toHaveBeenCalledWith('/paquetes/paquete-1/estado-sena');
  });
});
