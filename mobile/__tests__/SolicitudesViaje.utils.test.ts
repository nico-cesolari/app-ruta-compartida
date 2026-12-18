// Archivo: mobile/__tests__/SolicitudesViaje.utils.test.ts
import {
  coincideBusquedaSolicitud,
  agruparSolicitudesPorRuta,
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
