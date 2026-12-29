// Archivo: mobile/__tests__/SolicitudesViaje.utils.test.ts
import {
  coincideBusquedaSolicitud,
  agruparSolicitudesPorRuta,
  agruparAlertasPorDemanda,
  filtrarAlertasPorBusquedaYFecha,
  fechaSalidaSolicitud,
} from '../src/presentation/utils/SolicitudesViaje.utils';

describe('utilidades de pedidos de viaje', () => {
  it('busca coincidencias en origen o destino sin distinguir tildes ni mayúsculas', () => {
    expect(coincideBusquedaSolicitud('Córdoba', 'Villa María', 'villa maria')).toBe(true);
    expect(coincideBusquedaSolicitud('Leones, Córdoba', 'Rosario', 'CORDOBA')).toBe(true);
    expect(coincideBusquedaSolicitud('Leones', 'Rosario', 'Buenos Aires')).toBe(false);
  });

  it('trata el criterio vacío como una coincidencia y admite localidades ausentes', () => {
    expect(coincideBusquedaSolicitud('Leones', 'Rosario', '   ')).toBe(true);
    expect(coincideBusquedaSolicitud(null, undefined, 'Leones')).toBe(false);
  });

  it('agrupa alertas por recorrido sin distinguir tildes, mayúsculas ni espacios', () => {
    expect(agruparSolicitudesPorRuta([
      { origen: 'Villa María, Córdoba', destino: 'Rosario, Santa Fe' },
      { origen: 'VILLA MARIA, CORDOBA', destino: 'Rosario, Santa Fe' },
      { origen: '  Villa   María, Córdoba ', destino: 'ROSARIO, SANTA FE' },
      { origen: 'Leones, Córdoba', destino: 'Rosario, Santa Fe' },
    ])).toEqual([
      { origen: 'Villa María, Córdoba', destino: 'Rosario, Santa Fe', cantidad: 3 },
      { origen: 'Leones, Córdoba', destino: 'Rosario, Santa Fe', cantidad: 1 },
    ]);
  });

  it('mantiene separados los sentidos inversos y omite recorridos incompletos', () => {
    expect(agruparSolicitudesPorRuta([
      { origen: 'Córdoba', destino: 'Rosario' },
      { origen: 'Rosario', destino: 'Córdoba' },
      { origen: '', destino: 'Leones' },
      { origen: 'Villa María', destino: null },
    ])).toHaveLength(2);
  });

  it('agrupa recorridos y eventos, resume días y horarios y ordena por demanda', () => {
    const alertas = [
      {
        id: 'a1', origen: 'Córdoba, Córdoba', destino: 'Villa María, Córdoba',
        fecha_salida: '2026-12-23', hora_salida: '17:00', creado: '2026-12-20T10:00:00Z',
        cantidad_pasajeros: 1,
      },
      {
        id: 'a2', origen: 'CORDOBA', destino: 'VILLA MARIA',
        fecha_salida: '2026-12-23', hora_salida: '17:00', creado: '2026-12-21T10:00:00Z',
        cantidad_pasajeros: 2,
      },
      {
        id: 'a3', origen: 'Córdoba', destino: 'Villa María',
        fecha_salida: '2026-12-24', hora_salida: '19:30', creado: '2026-12-22T10:00:00Z',
        cantidad_pasajeros: 1,
      },
      {
        id: 'e1', origen: 'Córdoba', destino: 'Villa María',
        fecha_salida: '2026-12-24', hora_salida: '20:00', creado: '2026-12-22T13:00:00Z',
        evento_id: 'festival-penas', evento_nombre: 'Festival de Peñas',
      },
      {
        id: 'b1', origen: 'Bell Ville', destino: 'Villa María',
        fecha_salida: '2026-12-25', hora_salida: null, creado: '2026-12-22T12:00:00Z',
      },
    ];

    const grupos = agruparAlertasPorDemanda(alertas);
    expect(grupos[0].cantidadAlertas).toBe(3);
    expect(grupos[0].tipo).toBe('localidad');
    expect(grupos[0].origen).toBe('Córdoba');
    expect(grupos[0].destino).toBe('Villa María');
    expect(grupos[0].alertas.map(alerta => alerta.id)).toEqual(['a3', 'a2', 'a1']);
    expect(grupos[0].diasSolicitados).toEqual([
      { fecha: '2026-12-23', cantidad: 2, horarios: [{ hora: '17:00', cantidad: 2 }] },
      { fecha: '2026-12-24', cantidad: 1, horarios: [{ hora: '19:30', cantidad: 1 }] },
    ]);
    expect(grupos[1].tipo).toBe('evento');
    expect(grupos[1].eventoNombre).toBe('Festival de Peñas');
    expect(grupos[2].cantidadAlertas).toBe(1);
  });

  it('filtra por localidad o evento y aplica el rango de salida de forma inclusiva', () => {
    const alertas = [
      { id: 'a', origen: 'Córdoba', destino: 'Villa María', fecha_salida: '2026-12-23', evento_nombre: null },
      { id: 'b', origen: 'Bell Ville', destino: 'Villa María', fecha_salida: '2026-12-24', evento_nombre: 'Festival de Peñas' },
      { id: 'c', origen: 'Córdoba', destino: 'Leones', fecha_salida: '2026-12-25', evento_nombre: null },
    ];

    expect(filtrarAlertasPorBusquedaYFecha(alertas, 'villa maria', '2026-12-23', '2026-12-24').map(item => item.id))
      .toEqual(['a', 'b']);
    expect(filtrarAlertasPorBusquedaYFecha(alertas, 'festival', '2026-12-23', '2026-12-24').map(item => item.id))
      .toEqual(['b']);
    expect(filtrarAlertasPorBusquedaYFecha(alertas, '', '2026-12-24', '').map(item => item.id))
      .toEqual(['b', 'c']);
  });

  it('muestra hoy, mañana y fechas posteriores de forma legible', () => {
    const ahora = new Date(2026, 10, 21, 9, 0, 0);
    const hoy = new Date(2026, 10, 21, 14, 30, 0).toISOString();
    const manana = new Date(2026, 10, 22, 8, 15, 0).toISOString();
    const futuro = new Date(2026, 10, 25, 8, 15, 0).toISOString();

    expect(fechaSalidaSolicitud(hoy, ahora)).toMatch(/^Hoy · /);
    expect(fechaSalidaSolicitud(manana, ahora)).toMatch(/^Mañana · /);
    expect(fechaSalidaSolicitud(futuro, ahora)).not.toMatch(/^Hoy · |^Mañana · /);
  });

  it('interpreta fechas sin hora como fechas locales sin retroceder un día', () => {
    const ahora = new Date(2026, 10, 21, 9, 0, 0);
    expect(fechaSalidaSolicitud('2026-11-21', ahora)).toBe('Hoy');
    expect(fechaSalidaSolicitud('2026-11-22', ahora)).toBe('Mañana');
  });

  it('evita mostrar Invalid Date ante una fecha incorrecta', () => {
    expect(fechaSalidaSolicitud('fecha-invalida')).toBe('Fecha y horario a confirmar');
  });
});
