// Archivo: mobile/__tests__/PrepararCronologiaActividades.test.ts
import { prepararCronologiaActividades } from '../src/modules/actividades';

describe('prepararCronologiaActividades', () => {
  const solicitudes = [
    { id: 'reserva-antigua', estado: 'pendiente', viaje_id: 'v1', creado: '2026-10-01T10:00:00Z', es_demo: false },
    { id: 'reserva-demo', estado: 'pendiente', viaje_id: 'v1', creado: '2026-10-03T10:00:00Z', es_demo: true },
    { id: 'reserva-nueva', estado: 'pendiente', viaje_id: 'v1', creado: '2026-10-05T10:00:00Z', es_demo: false },
  ];
  const paquetes = [
    { id: 'paquete-antiguo', estado: 'pendiente', creado: Math.floor(Date.parse('2026-10-02T10:00:00Z') / 1000), esDemo: false },
    { id: 'paquete-demo', estado: 'pendiente', creado: Math.floor(Date.parse('2026-10-04T10:00:00Z') / 1000), esDemo: true },
  ];

  it('une y ordena reservas y envíos del más reciente al más antiguo', () => {
    const resultado = prepararCronologiaActividades(solicitudes, paquetes, true);
    expect(resultado.map(item => item.tipo === 'reserva' ? item.solicitud.id : item.paquete.id)).toEqual([
      'reserva-nueva',
      'paquete-demo',
      'reserva-demo',
      'paquete-antiguo',
      'reserva-antigua',
    ]);
  });

  it('excluye datos demo cuando el modo demo está desactivado', () => {
    const resultado = prepararCronologiaActividades(solicitudes, paquetes, false);
    expect(resultado.map(item => item.tipo === 'reserva' ? item.solicitud.id : item.paquete.id)).toEqual([
      'reserva-nueva',
      'paquete-antiguo',
      'reserva-antigua',
    ]);
  });

  it('descarta reservas y paquetes nulos antes de consultar sus estados', () => {
    const resultado = prepararCronologiaActividades(
      [solicitudes[0], null],
      [paquetes[0], null],
      true,
    );

    expect(resultado).toHaveLength(2);
    expect(resultado.every(actividad => (
      actividad.tipo === 'reserva'
        ? actividad.solicitud.estado === 'pendiente'
        : actividad.paquete.estado === 'pendiente'
    ))).toBe(true);
  });

  it('no modifica los arreglos originales', () => {
    const solicitudesAntes = [...solicitudes];
    const paquetesAntes = [...paquetes];
    prepararCronologiaActividades(solicitudes, paquetes, false);
    expect(solicitudes).toEqual(solicitudesAntes);
    expect(paquetes).toEqual(paquetesAntes);
  });
});
