// Archivo: mobile/__tests__/FiltrarActividades.test.ts
import {
  actividadEstaCancelada, coincideBusquedaActividad, filtrarActividades, normalizarTextoActividad,
  type ActividadCronologica,
} from '../src/modules/actividades';

type Solicitud = { id: string; creado: string; es_demo?: boolean; estado: string; fecha_salida?: string | null; viaje_id: string; origen?: string | null; destino?: string | null; conductor_nombre?: string | null; pasajero_nombre?: string | null };
type Paquete = { id: string; creado: number; esDemo?: boolean; estado: string; viajeResumen?: string | null; descripcion?: string | null; destinatario?: string | null; tamano?: string | null };
const AHORA = new Date('2026-11-01T12:00:00-03:00').getTime();
const actividades: ActividadCronologica<Solicitud, Paquete>[] = [
  { tipo: 'reserva', fecha: 1, solicitud: { id: 's1', creado: '2026-11-01T10:00:00Z', estado: 'aceptada', fecha_salida: '2026-11-01T15:00:00-03:00', viaje_id: '1', origen: 'Villa María', destino: 'Córdoba' } },
  { tipo: 'reserva', fecha: 2, solicitud: { id: 's2', creado: '2026-11-01T10:00:00Z', estado: 'aceptada', fecha_salida: '2026-11-01T09:00:00-03:00', viaje_id: '2', origen: 'Rosario', destino: 'Santa Fe' } },
  { tipo: 'reserva', fecha: 3, solicitud: { id: 's3', creado: '2026-11-01T10:00:00Z', estado: 'rechazada', viaje_id: '3', origen: 'Bell Ville', destino: 'Villa María' } },
  { tipo: 'envio', fecha: 4, paquete: { id: 'p1', creado: 1, estado: 'entregado', viajeResumen: 'Córdoba → Rosario', descripcion: 'Documentos' } },
  { tipo: 'envio', fecha: 5, paquete: { id: 'p2', creado: 2, estado: 'cancelado', viajeResumen: 'Villa María → Córdoba' } },
];
describe('filtrarActividades', () => {
  it('normaliza acentos y busca localidades sin distinguir mayúsculas', () => {
    expect(coincideBusquedaActividad('Pasajero: María', 'maria')).toBe(true);
    expect(coincideBusquedaActividad('Córdoba', 'rosario')).toBe(false);
    expect(normalizarTextoActividad('  VILLA María ')).toBe('villa maria');
    expect(filtrarActividades(actividades, { busqueda: 'maria', filtro: 'proximas', ahora: AHORA }).map(a => a.fecha)).toEqual([1]);
  });
  it('separa próximas y pasadas usando fecha de salida y estado de envío', () => {
    expect(filtrarActividades(actividades, { busqueda: '', filtro: 'proximas', ahora: AHORA }).map(a => a.fecha)).toEqual([1]);
    expect(filtrarActividades(actividades, { busqueda: '', filtro: 'pasadas', ahora: AHORA }).map(a => a.fecha)).toEqual([2, 4]);
  });
  it('mantiene canceladas y rechazadas en la categoría cerradas', () => {
    const cerradas = filtrarActividades(actividades, { busqueda: '', filtro: 'canceladas', ahora: AHORA });
    expect(cerradas.map(a => a.fecha)).toEqual([3, 5]);
    expect(cerradas.every(actividadEstaCancelada)).toBe(true);
  });
  it('busca en los datos enriquecidos del viaje', () => {
    const resultado = filtrarActividades(actividades, {
      busqueda: 'conductora ana', filtro: 'proximas', ahora: AHORA,
      detallesViajes: { '1': { conductor_nombre: 'Conductora Ana' } },
    });
    expect(resultado.map(a => a.fecha)).toEqual([1]);
  });
  it('no muta la colección y considera próximas las fechas inválidas', () => {
    const invalida: ActividadCronologica<Solicitud, Paquete> = {
      tipo: 'reserva', fecha: 6, solicitud: { id: 's6', creado: '2026-11-01T10:00:00Z', estado: 'aceptada', fecha_salida: 'sin-fecha', viaje_id: '6' },
    };
    const original = [...actividades, invalida];
    const copia = [...original];
    expect(filtrarActividades(original, { busqueda: '', filtro: 'proximas', ahora: AHORA })).toContain(invalida);
    expect(original).toEqual(copia);
  });
});
