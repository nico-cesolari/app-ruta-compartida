// Archivo: mobile/__tests__/ResumenConductor.test.ts
import { ObtenerResumenConductorUseCase } from '../src/modules/viajes/application/ObtenerResumenConductor';
import type { ResumenConductorRepository } from '../src/modules/viajes/domain/ResumenConductor';

describe('ObtenerResumenConductorUseCase', () => {
  it('selecciona el próximo viaje, excluye viajes cerrados y cuenta solicitudes pendientes', async () => {
    const repo: jest.Mocked<ResumenConductorRepository> = {
      listarViajes: jest.fn().mockResolvedValue([
        { id: 'cerrado', estado: 'finalizado', origen: 'A', destino: 'B', fechaSalida: '2026-11-02T10:00:00-03:00' },
        { id: 'posterior', estado: 'publicado', origen: 'Villa María', destino: 'Córdoba', fechaSalida: '2026-11-03T10:00:00-03:00' },
        { id: 'proximo', estado: 'publicado', origen: 'Bell Ville', destino: 'Villa María', fechaSalida: '2026-11-01T10:00:00-03:00' },
      ]),
      listarSolicitudes: jest.fn()
        .mockResolvedValueOnce([{ estado: 'pendiente' }, { estado: 'aceptada' }])
        .mockResolvedValueOnce([{ estado: 'pendiente' }, { estado: 'pendiente' }]),
    };
    const referencia = new Date('2026-10-31T12:00:00-03:00');
    const resumen = await new ObtenerResumenConductorUseCase(repo).ejecutar(referencia);

    expect(resumen.proximoViaje).toEqual({
      id: 'proximo',
      origen: 'Bell Ville',
      destino: 'Villa María',
      fechaSalida: '2026-11-01T10:00:00-03:00',
      enCurso: false,
    });
    expect(resumen.solicitudesPendientes).toBe(3);
    expect(resumen.solicitudesPendientesCompleto).toBe(true);
    expect(repo.listarSolicitudes).toHaveBeenCalledTimes(2);
    expect(repo.listarSolicitudes).not.toHaveBeenCalledWith('cerrado');
  });

  it('mantiene como próximo un viaje completo que todavía no se realizó', async () => {
    const repo: jest.Mocked<ResumenConductorRepository> = {
      listarViajes: jest.fn().mockResolvedValue([
        { id: 'lleno', estado: 'completo', origen: 'Leones', destino: 'Córdoba', fechaSalida: '2026-11-22T08:00:00-03:00' },
        { id: 'publicado', estado: 'publicado', origen: 'Leones', destino: 'Villa María', fechaSalida: '2026-11-23T10:00:00-03:00' },
        { id: 'cancelado', estado: 'cancelado', origen: 'A', destino: 'B', fechaSalida: '2026-11-22T07:00:00-03:00' },
      ]),
      listarSolicitudes: jest.fn().mockResolvedValue([]),
    };

    const resumen = await new ObtenerResumenConductorUseCase(repo).ejecutar(
      new Date('2026-11-21T12:00:00-03:00'),
    );

    expect(resumen.proximoViaje).toEqual({
      id: 'lleno',
      origen: 'Leones',
      destino: 'Córdoba',
      fechaSalida: '2026-11-22T08:00:00-03:00',
      enCurso: false,
    });
    expect(resumen.solicitudesPendientesCompleto).toBe(true);
    expect(repo.listarSolicitudes).toHaveBeenCalledWith('lleno');
    expect(repo.listarSolicitudes).toHaveBeenCalledWith('publicado');
    expect(repo.listarSolicitudes).not.toHaveBeenCalledWith('cancelado');
  });

  it('marca como En curso un viaje cuyo estado GPS está activo en el servidor', async () => {
    const repo: jest.Mocked<ResumenConductorRepository> = {
      listarViajes: jest.fn().mockResolvedValue([
        { id: 'en-curso', estado: 'publicado', origen: 'Leones', destino: 'Villa María', fechaSalida: '2026-11-30T08:00:00-03:00' },
      ]),
      listarSolicitudes: jest.fn().mockResolvedValue([{ estado: 'aceptada' }]),
      obtenerEstadoSeguimiento: jest.fn().mockResolvedValue(true),
    };

    const resumen = await new ObtenerResumenConductorUseCase(repo).ejecutar(
      new Date('2026-12-02T12:00:00-03:00'),
    );

    expect(resumen.proximoViaje?.id).toBe('en-curso');
    expect(resumen.proximoViaje?.enCurso).toBe(true);
    expect(repo.obtenerEstadoSeguimiento).toHaveBeenCalledWith('en-curso');
  });

  it('prioriza un viaje con GPS activo sobre una salida futura', async () => {
    const repo: jest.Mocked<ResumenConductorRepository> = {
      listarViajes: jest.fn().mockResolvedValue([
        { id: 'salida-futura', estado: 'publicado', origen: 'Leones', destino: 'Córdoba', fechaSalida: '2026-12-03T08:00:00-03:00' },
        { id: 'en-curso', estado: 'publicado', origen: 'Villa María', destino: 'Rosario', fechaSalida: '2026-12-01T08:00:00-03:00' },
      ]),
      listarSolicitudes: jest.fn().mockResolvedValue([]),
      obtenerEstadoSeguimiento: jest.fn().mockImplementation(async viajeId => viajeId === 'en-curso'),
    };

    const resumen = await new ObtenerResumenConductorUseCase(repo).ejecutar(
      new Date('2026-12-02T12:00:00-03:00'),
    );

    expect(resumen.proximoViaje?.id).toBe('en-curso');
    expect(resumen.proximoViaje?.enCurso).toBe(true);
    expect(repo.obtenerEstadoSeguimiento).toHaveBeenCalledTimes(2);
  });

  it('mantiene el próximo viaje pero marca incompleto el total si falla una consulta', async () => {
    const repo: jest.Mocked<ResumenConductorRepository> = {
      listarViajes: jest.fn().mockResolvedValue([
        { id: 'a', estado: 'publicado', origen: 'A', destino: 'B', fechaSalida: '2026-11-01T10:00:00-03:00' },
        { id: 'b', estado: 'publicado', origen: 'B', destino: 'C', fechaSalida: '2026-11-02T10:00:00-03:00' },
      ]),
      listarSolicitudes: jest.fn()
        .mockRejectedValueOnce(new Error('sin conexión'))
        .mockResolvedValueOnce([{ estado: 'pendiente' }]),
    };
    const resumen = await new ObtenerResumenConductorUseCase(repo).ejecutar(new Date('2026-10-31T12:00:00-03:00'));
    expect(resumen.proximoViaje).not.toBeNull();
    expect(resumen.proximoViaje?.origen).toBe('A');
    expect(resumen.solicitudesPendientes).toBe(1);
    expect(resumen.solicitudesPendientesCompleto).toBe(false);
  });
});
