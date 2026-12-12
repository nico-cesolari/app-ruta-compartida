// Archivo: mobile/__tests__/MisViajes.utils.test.ts
import { calcularDisponibilidadAsientos, calcularResumenCapacidadAsientos, coincideBusquedaRuta, estadoTexto, etiquetaGrupoFechaViaje, fechaViajeLegible } from '../src/presentation/utils/MisViajes.utils';

describe('utilidades de Mis Viajes', () => {
  it('traduce los estados de viaje a etiquetas visibles', () => {
    expect(estadoTexto('publicado')).toBe('Publicado');
    expect(estadoTexto('completo')).toBe('Completo');
    expect(estadoTexto('finalizado')).toBe('Finalizado');
    expect(estadoTexto('cancelado')).toBe('Cancelado');
  });

  it('distingue hoy, mañana y fechas inválidas con una referencia fija', () => {
    const ahora = new Date('2026-11-07T11:00:00.000Z'); // 08:00 en Argentina.
    const hoy = '2026-11-07T13:15:00.000Z';
    const manana = '2026-11-08T13:15:00.000Z';
    const futuro = '2026-11-12T13:15:00.000Z';

    expect(fechaViajeLegible(hoy, ahora)).toMatch(/^Hoy · /);
    expect(fechaViajeLegible(manana, ahora)).toMatch(/^Mañana · /);
    expect(fechaViajeLegible(futuro, ahora)).toMatch(/^Jue 12 nov · /);
    expect(fechaViajeLegible('fecha-invalida', ahora)).toBe('Fecha a confirmar');
  });

  it('detecta mañana al cruzar la medianoche argentina aunque UTC siga en el mismo día', () => {
    const ahora = new Date('2026-11-07T02:00:00.000Z'); // 23:00 del día anterior en Argentina.
    expect(fechaViajeLegible('2026-11-07T04:00:00.000Z', ahora)).toMatch(/^Mañana · 01:00$/);
  });
});

describe('agrupación diaria de Mis Viajes', () => {
  it('mantiene el día civil de Córdoba y evita repetir la hora en el separador', () => {
    const referencia = new Date('2026-11-07T11:00:00.000Z');
    expect(etiquetaGrupoFechaViaje('2026-11-07T13:15:00.000Z', referencia)).toBe('HOY');
    expect(etiquetaGrupoFechaViaje('2026-11-08T13:15:00.000Z', referencia)).toBe('MAÑANA');
    expect(etiquetaGrupoFechaViaje('2026-11-12T13:15:00.000Z', referencia)).toMatch(/^JUE 12 NOV$/);
  });
});

describe('búsqueda de rutas en Mis Viajes', () => {
  it('encuentra coincidencias en origen o destino ignorando mayúsculas y tildes', () => {
    expect(coincideBusquedaRuta('Córdoba', 'Villa María', 'villa maria')).toBe(true);
    expect(coincideBusquedaRuta('Leones, Córdoba', 'Rosario', 'CORDOBA')).toBe(true);
    expect(coincideBusquedaRuta('Leones', 'Rosario', 'buenos aires')).toBe(false);
  });

  it('considera vacío el criterio sin texto y tolera localidades opcionales', () => {
    expect(coincideBusquedaRuta('Leones', 'Rosario', '   ')).toBe(true);
    expect(coincideBusquedaRuta(null, undefined, 'leones')).toBe(false);
  });
});

describe('disponibilidad de asientos', () => {
  it('normaliza cantidades y calcula el porcentaje disponible', () => {
    expect(calcularDisponibilidadAsientos(4, 3)).toEqual({
      total: 4,
      disponibles: 3,
      porcentajeDisponibles: 75,
    });
  });

  it('limita las plazas disponibles al total y evita porcentajes inválidos', () => {
    expect(calcularDisponibilidadAsientos(4, 9)).toEqual({
      total: 4,
      disponibles: 4,
      porcentajeDisponibles: 100,
    });
    expect(calcularDisponibilidadAsientos(4, -2)).toEqual({
      total: 4,
      disponibles: 0,
      porcentajeDisponibles: 0,
    });
  });

  it('tolera valores no finitos y viajes sin asientos configurados', () => {
    expect(calcularDisponibilidadAsientos(Number.NaN, 2)).toEqual({
      total: 0,
      disponibles: 0,
      porcentajeDisponibles: 0,
    });
    expect(calcularDisponibilidadAsientos(0, Number.POSITIVE_INFINITY)).toEqual({
      total: 0,
      disponibles: 0,
      porcentajeDisponibles: 0,
    });
  });

  it('separa reservas confirmadas, solicitudes pendientes, acompañantes y plazas bloqueadas', () => {
    const layout = ['s1', 's2', 's3', 's4', 's5', 's6'].map(id => ({
      id,
      etiqueta: id,
      rol: 'pasajero' as const,
      x: 10,
      y: 10,
      width: 20,
      height: 15,
    }));

    expect(calcularResumenCapacidadAsientos({
      asientos_totales: 6,
      asientos_disponibles: 1,
      layout_asientos: layout,
      asientos_reservados: ['s1', 's2', 's3', 's1', 'desconocido'],
      asientos_reservados_pendientes: ['s2', 's2'],
      asientos_ocupados: ['s1', 's3', 's4'],
      asientos_ocupados_conductor: ['s4', 's4'],
      asientos_no_disponibles: ['s5', 's5'],
    })).toEqual({
      total: 6,
      disponibles: 1,
      porcentajeDisponibles: 17,
      confirmadas: 2,
      pendientes: 1,
      acompanantes: 1,
      noDisponibles: 1,
      tieneDetalleEstados: true,
    });
  });

  it('mantiene compatibilidad con respuestas antiguas que solo informan asientos ocupados', () => {
    const resumen = calcularResumenCapacidadAsientos({
      asientos_totales: 4,
      asientos_disponibles: 2,
      asientos_ocupados: ['s1', 's2'],
      asientos_ocupados_conductor: ['s2'],
    });

    expect(resumen.confirmadas).toBe(1);
    expect(resumen.acompanantes).toBe(1);
    expect(resumen.disponibles).toBe(2);
  });

  it('no presenta un desglose inventado cuando la API no envía estados de asientos', () => {
    const resumen = calcularResumenCapacidadAsientos({
      asientos_totales: 4,
      asientos_disponibles: 3,
    });

    expect(resumen.tieneDetalleEstados).toBe(false);
    expect(resumen.confirmadas).toBe(0);
    expect(resumen.pendientes).toBe(0);
  });
});
