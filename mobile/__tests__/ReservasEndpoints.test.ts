// Archivo: mobile/__tests__/ReservasEndpoints.test.ts
import type { AuthorizedApi } from '../src/data/datasources/AuthorizedApi';
import { crearReservasEndpoints } from '../src/modules/reservas/data/ReservasEndpoints';

describe('ReservasEndpoints', () => {
  it('envía la solicitud con los nombres de campos que espera la API', async () => {
    const post = jest.fn().mockResolvedValue({
      id: 'solicitud-1',
      estado: 'pendiente',
      cantidad_asientos: 1,
    });
    const api = { post } as unknown as AuthorizedApi;
    const endpoints = crearReservasEndpoints(api);

    await endpoints.solicitarReserva(
      'viaje/1',
      1,
      'efectivo',
      ['A1'],
      [{ nombre: 'Eva', apellido: 'Sol', metodo_pago: 'efectivo' }],
      undefined,
      'reserva-reintento-0001',
      'otro',
      'Trámite personal',
    );

    expect(post).toHaveBeenCalledWith('/viajes/viaje%2F1/solicitudes', {
      cantidad_asientos: 1,
      motivo_viaje: 'otro',
      detalle_motivo_viaje: 'Trámite personal',
      metodo_pago: 'efectivo',
      asientos_ids: ['A1'],
      pasajeros: [{ nombre: 'Eva', apellido: 'Sol', metodo_pago: 'efectivo' }],
      viaja_con_mascota: false,
      cantidad_mascotas: 0,
      detalle_mascotas: '',
      viaja_con_bebe: false,
      cantidad_bebes: 0,
      detalle_bebes: '',
      confirmo_condiciones_bebe: false,
    }, { headers: { 'Idempotency-Key': 'reserva-reintento-0001' } });
  });

  it('descarta elementos nulos y sin claves de estado en las listas de solicitudes', async () => {
    const get = jest.fn().mockResolvedValue({
      solicitudes: [
        null,
        { id: 'solicitud-1', viaje_id: 'viaje-1', estado: 'pendiente' },
        { id: 'solicitud-invalida', viaje_id: 'viaje-1' },
      ],
    });
    const endpoints = crearReservasEndpoints({ get } as unknown as AuthorizedApi);

    const resultado = await endpoints.obtenerMisSolicitudes();

    expect(resultado).toEqual([
      { id: 'solicitud-1', viaje_id: 'viaje-1', estado: 'pendiente' },
    ]);
  });

  it('consulta la lista de pasajeros guardados en su recurso', async () => {
    const post = jest.fn();
    const get = jest.fn().mockResolvedValue({ pasajeros: [] });
    const api = { post, get } as unknown as AuthorizedApi;
    const endpoints = crearReservasEndpoints(api);

    await endpoints.obtenerPasajerosGuardados();
    expect(get).toHaveBeenCalledWith('/me/pasajeros-guardados');
  });

  it('consulta el viaje asociado a una solicitud sin descargar datos personales', async () => {
    const get = jest.fn().mockResolvedValue({ viaje_id: 'viaje-1' });
    const endpoints = crearReservasEndpoints({ get } as unknown as AuthorizedApi);

    await expect(endpoints.obtenerContextoSolicitud('solicitud/1')).resolves.toEqual({
      viaje_id: 'viaje-1',
    });

    expect(get).toHaveBeenCalledWith('/solicitudes/solicitud%2F1/contexto');
  });
});


  it('envía las coordenadas del punto de encuentro para activar avisos automáticos', async () => {
    const put = jest.fn().mockResolvedValue({
      ok: true,
      punto_encuentro: 'Terminal',
      punto_encuentro_actualizado: '2026-12-04T12:00:00Z',
      punto_encuentro_latitud: -32.4,
      punto_encuentro_longitud: -63.2,
      aviso_cercania_disponible: true,
    });
    const endpoints = crearReservasEndpoints({ put } as unknown as AuthorizedApi);

    await expect(endpoints.guardarPuntoEncuentro(
      'solicitud/1',
      'Terminal',
      { latitud: -32.4, longitud: -63.2 },
    )).resolves.toMatchObject({
      aviso_cercania_disponible: true,
      punto_encuentro_latitud: -32.4,
      punto_encuentro_longitud: -63.2,
    });

    expect(put).toHaveBeenCalledWith(
      '/solicitudes/solicitud%2F1/punto-encuentro',
      { punto_encuentro: 'Terminal', latitud: -32.4, longitud: -63.2 },
    );
  });
