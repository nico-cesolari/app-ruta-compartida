// Archivo: mobile/__tests__/ReservaRepositoryImpl.test.ts
import { ReservaRepositoryImpl } from '../src/modules/reservas/data/ReservaRepositoryImpl';
import type { OperacionesReservas } from '../src/modules/reservas';

describe('ReservaRepositoryImpl', () => {
  it('traduce la respuesta HTTP al resultado de dominio de una solicitud', async () => {
    const solicitudHttp = {
      id: 'solicitud-42',
      estado: 'pendiente' as const,
      cantidad_asientos: 2,
      fecha_salida: '2026-11-03T09:00:00',
      punto_encuentro: 'Terminal',
      precio_por_asiento: 6500,
      metodo_pago: 'transferencia',
      viaje_id: 'viaje-interno',
      pasajero_id: 'pasajero-interno',
    };
    const solicitarReserva = jest.fn().mockResolvedValue(solicitudHttp);
    const repositorio = new ReservaRepositoryImpl({ solicitarReserva } as unknown as OperacionesReservas);

    await expect(repositorio.solicitar({
      viajeId: 'viaje-42',
      cantidadAsientos: 2,
      motivoViaje: 'trabajo',
      detalleMotivoViaje: '',
      metodoPago: 'transferencia',
      asientosIds: ['A1', 'A2'],
      pasajeros: [
        { nombre: 'Ana', apellido: 'Paz', metodo_pago: 'transferencia' },
        { nombre: 'Luis', apellido: 'Díaz', metodo_pago: 'efectivo' },
      ],
      acompanantes: {
        viaja_con_mascota: false,
        cantidad_mascotas: 0,
        detalle_mascotas: '',
        viaja_con_bebe: false,
        cantidad_bebes: 0,
        detalle_bebes: '',
        confirmo_condiciones_bebe: false,
      },
    })).resolves.toEqual({
      id: 'solicitud-42',
      estado: 'pendiente',
      cantidad_asientos: 2,
      fecha_salida: '2026-11-03T09:00:00',
      punto_encuentro: 'Terminal',
      precio_por_asiento: 6500,
      metodo_pago: 'transferencia',
    });

    expect(solicitarReserva).toHaveBeenCalledWith(
      'viaje-42',
      2,
      'transferencia',
      ['A1', 'A2'],
      [
        { nombre: 'Ana', apellido: 'Paz', metodo_pago: 'transferencia' },
        { nombre: 'Luis', apellido: 'Díaz', metodo_pago: 'efectivo' },
      ],
      {
        viaja_con_mascota: false,
        cantidad_mascotas: 0,
        detalle_mascotas: '',
        viaja_con_bebe: false,
        cantidad_bebes: 0,
        detalle_bebes: '',
        confirmo_condiciones_bebe: false,
      },
      undefined,
      'trabajo',
      '',
    );
  });
  it('traduce decisiones masivas al identificador de dominio', async () => {
    const decidirSolicitudes = jest.fn().mockResolvedValue({
      resultados: [{ solicitud_id: 'sol-9', ok: true, estado: 'aceptada' }],
    });
    const endpoints = { decidirSolicitudes } as unknown as OperacionesReservas;
    const repositorio = new ReservaRepositoryImpl(endpoints);

    await expect(repositorio.decidir(['sol-9'], 'aceptar')).resolves.toEqual({
      resultados: [{ solicitudId: 'sol-9', ok: true, estado: 'aceptada', motivo: undefined }],
    });
  });

  it('separa el punto de encuentro de la fecha de su última actualización', async () => {
    const guardarPuntoEncuentro = jest.fn().mockResolvedValue({
      ok: true,
      punto_encuentro: 'Terminal de ómnibus',
      punto_encuentro_actualizado: '2026-11-01T18:30:00',
    });
    const endpoints = { guardarPuntoEncuentro } as unknown as OperacionesReservas;
    const repositorio = new ReservaRepositoryImpl(endpoints);

    await expect(repositorio.guardarPuntoEncuentro('sol-10', 'Terminal de ómnibus')).resolves.toEqual({
      ok: true,
      puntoEncuentro: 'Terminal de ómnibus',
      puntoEncuentroActualizado: '2026-11-01T18:30:00',
    });
  });

  it('adapta un pasajero guardado sin filtrar datos de transporte', async () => {
    const guardarPasajero = jest.fn().mockResolvedValue({
      id: 'pasajero-guardado-1',
      nombre: 'Eva',
      apellido: 'Sol',
      usuario_id: null,
      fecha_nacimiento: '1994-04-12',
      nacionalidad: 'Argentina',
      genero: 'femenino',
      creado: '2026-11-01T10:00:00',
    });
    const endpoints = { guardarPasajero } as unknown as OperacionesReservas;
    const repositorio = new ReservaRepositoryImpl(endpoints);

    await expect(repositorio.guardarPasajero({
      nombre: 'Eva',
      apellido: 'Sol',
      nacionalidad: 'Argentina',
      fecha_nacimiento: '1994-04-12',
      genero: 'femenino',
    })).resolves.toMatchObject({
      id: 'pasajero-guardado-1',
      nombre: 'Eva',
      apellido: 'Sol',
      nacionalidad: 'Argentina',
    });
  });

});
