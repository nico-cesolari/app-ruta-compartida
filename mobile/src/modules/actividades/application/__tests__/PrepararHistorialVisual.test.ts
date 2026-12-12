// Archivo: mobile/src/modules/actividades/application/__tests__/PrepararHistorialVisual.test.ts
import {
  agruparHistorialActividad,
  categorizarActividad,
  filtrarHistorialActividad,
} from '../PrepararHistorialVisual';

interface Actividad {
  id: string;
  tipo: string;
  creado: string;
}

const actividad = (id: string, tipo: string, creado: string): Actividad => ({ id, tipo, creado });

describe('PrepararHistorialVisual', () => {
  it('clasifica primero las cancelaciones y reconoce reservas y viajes', () => {
    expect(categorizarActividad('reserva_cancelada')).toBe('cancelacion');
    expect(categorizarActividad('solicitud_reserva_creada')).toBe('reserva');
    expect(categorizarActividad('viaje_publicado')).toBe('viaje');
    expect(categorizarActividad('inicio_sesion')).toBe('otra');
  });

  it('filtra por categoría y no modifica la lista original', () => {
    const original = [
      actividad('1', 'viaje_publicado', '2026-11-30T12:00:00.000Z'),
      actividad('2', 'reserva_creada', '2026-11-30T11:00:00.000Z'),
      actividad('3', 'reserva_cancelada', '2026-11-30T10:00:00.000Z'),
    ];
    const copia = [...original];

    expect(filtrarHistorialActividad(original, 'reservas').map(item => item.id)).toEqual(['2']);
    expect(filtrarHistorialActividad(original, 'cancelaciones').map(item => item.id)).toEqual(['3']);
    expect(filtrarHistorialActividad(original, 'viajes').map(item => item.id)).toEqual(['1']);
    expect(filtrarHistorialActividad(original, 'todas')).toEqual(original);
    expect(original).toEqual(copia);
  });

  it('agrupa por día local y muestra primero las acciones más recientes', () => {
    const ahora = new Date(2026, 10, 30, 12, 0, 0);
    const hoy = new Date(2026, 10, 30, 10, 0, 0).toISOString();
    const ayer = new Date(2026, 10, 29, 10, 0, 0).toISOString();
    const resultado = agruparHistorialActividad([
      actividad('vieja', 'viaje', ayer),
      actividad('primera', 'reserva', hoy),
      actividad('segunda', 'reserva', new Date(2026, 10, 30, 11, 0, 0).toISOString()),
    ], ahora);

    expect(resultado.map(grupo => grupo.titulo)).toEqual(['Hoy', 'Ayer']);
    expect(resultado[0].actividades.map(item => item.id)).toEqual(['segunda', 'primera']);
  });

  it('ubica los registros con fecha inválida al final', () => {
    const resultado = agruparHistorialActividad([
      actividad('sin-fecha', 'viaje', 'no-es-fecha'),
      actividad('con-fecha', 'viaje', '2026-11-30T10:00:00.000Z'),
    ], new Date(2026, 10, 30, 12));

    expect(resultado.map(grupo => grupo.clave)).toEqual(['2026-11-30', 'sin-fecha']);
    expect(resultado[1].titulo).toBe('Fecha no disponible');
  });
});
