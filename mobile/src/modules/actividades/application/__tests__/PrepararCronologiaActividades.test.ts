// Archivo: mobile/src/modules/actividades/application/__tests__/PrepararCronologiaActividades.test.ts
import { prepararCronologiaActividades } from '../PrepararCronologiaActividades';
import type { PaqueteActividad, SolicitudActividad } from '../TiposActividad';

const solicitud = (id: string, creado: string, es_demo = false): SolicitudActividad => ({
  id,
  creado,
  es_demo,
  estado: 'pendiente',
  viaje_id: `viaje-${id}`,
});

const paquete = (id: string, creado: number, esDemo = false): PaqueteActividad => ({
  id,
  creado,
  esDemo,
  estado: 'pendiente',
});

describe('prepararCronologiaActividades', () => {
  it('combina reservas y paquetes en orden cronológico descendente', () => {
    const resultado = prepararCronologiaActividades<SolicitudActividad, PaqueteActividad>(
      [solicitud('reserva-1', '2026-10-31T10:00:00.000Z')],
      [paquete('paquete-1', 1793444400)],
      false,
    );

    expect(resultado.map(item => item.tipo === 'reserva' ? item.solicitud.id : item.paquete.id))
      .toEqual(['paquete-1', 'reserva-1']);
  });

  it('excluye datos de demostración cuando no deben mostrarse', () => {
    const resultado = prepararCronologiaActividades<SolicitudActividad, PaqueteActividad>(
      [solicitud('real', '2026-10-31T10:00:00.000Z'), solicitud('demo', '2026-10-31T11:00:00.000Z', true)],
      [paquete('real-paquete', 1790848800), paquete('demo-paquete', 1793445300, true)],
      false,
    );

    expect(resultado).toHaveLength(2);
    expect(resultado.every(item => item.tipo === 'reserva'
      ? !item.solicitud.es_demo
      : !item.paquete.esDemo)).toBe(true);
  });

  it('conserva datos de demostración cuando se habilitan explícitamente', () => {
    const resultado = prepararCronologiaActividades<SolicitudActividad, PaqueteActividad>(
      [solicitud('demo', '2026-10-31T10:00:00.000Z', true)],
      [paquete('demo-paquete', 1790848800, true)],
      true,
    );

    expect(resultado).toHaveLength(2);
  });

  it('ubica al final las reservas con fecha inválida', () => {
    const resultado = prepararCronologiaActividades<SolicitudActividad, PaqueteActividad>(
      [solicitud('invalida', 'fecha-invalida'), solicitud('valida', '2026-10-31T10:00:00.000Z')],
      [],
      true,
    );

    expect(resultado.map(item => item.tipo === 'reserva' ? item.solicitud.id : item.paquete.id))
      .toEqual(['valida', 'invalida']);
  });

  it('no modifica los arreglos recibidos', () => {
    const solicitudes = [solicitud('reserva', '2026-10-31T10:00:00.000Z')];
    const paquetes = [paquete('paquete', 1790848800)];
    const solicitudesOriginales = [...solicitudes];
    const paquetesOriginales = [...paquetes];

    prepararCronologiaActividades(solicitudes, paquetes, true);

    expect(solicitudes).toEqual(solicitudesOriginales);
    expect(paquetes).toEqual(paquetesOriginales);
  });
});
