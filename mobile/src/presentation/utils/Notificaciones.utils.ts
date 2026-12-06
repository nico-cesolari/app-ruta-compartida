// Archivo: mobile/src/presentation/utils/Notificaciones.utils.ts
// ¿Para qué sirve? Define operaciones de presentación independientes del ciclo de vida de notificaciones.
// ¿Qué hace? Ordena los elementos por fecha sin modificar la colección de entrada.

import type { NotificacionDto } from '../../modules/viajes';

/** Ordena primero las notificaciones más recientes y tolera fechas no válidas. */
export function ordenarPorFecha(notificaciones: NotificacionDto[]): NotificacionDto[] {
  return [...notificaciones].sort((a, b) => {
    const diferencia = new Date(b.creado).getTime() - new Date(a.creado).getTime();
    if (Number.isNaN(diferencia)) return 0;
    if (diferencia !== 0) return diferencia;
    return b.id.localeCompare(a.id);
  });
}


export type FiltroNotificaciones = 'todas' | 'sin-leer' | 'leidas';

export interface GrupoNotificacionesPorFecha {
  clave: string;
  etiqueta: string;
  sinLeer: NotificacionDto[];
  leidas: NotificacionDto[];
}

/** Obtiene el día civil de Córdoba, sin desplazar fechas por la zona del dispositivo. */
function claveDiaNotificacion(fecha: Date): string {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Cordoba',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha);
  const valor = (tipo: string) => partes.find(parte => parte.type === tipo)?.value ?? '';
  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}

/** Divide la bandeja por día civil y estado, conservando la fecha más reciente primero. */
export function agruparNotificacionesPorFecha(
  notificaciones: NotificacionDto[],
  referencia: Date = new Date(),
): GrupoNotificacionesPorFecha[] {
  const claveHoy = claveDiaNotificacion(referencia);
  const [anio, mes, dia] = claveHoy.split('-').map(Number);
  const claveAyer = new Date(Date.UTC(anio, mes - 1, dia - 1)).toISOString().slice(0, 10);
  const grupos = new Map<string, GrupoNotificacionesPorFecha>();

  for (const notificacion of ordenarPorFecha(notificaciones)) {
    const instante = new Date(notificacion.creado);
    const valida = Number.isFinite(instante.getTime());
    const clave = valida ? claveDiaNotificacion(instante) : 'sin-fecha';
    let grupo = grupos.get(clave);
    if (!grupo) {
      let etiqueta = 'FECHA NO DISPONIBLE';
      if (clave === claveHoy) etiqueta = 'HOY';
      else if (clave === claveAyer) etiqueta = 'AYER';
      else if (valida) {
        etiqueta = instante.toLocaleDateString('es-AR', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          timeZone: 'America/Argentina/Cordoba',
        }).replace(/[.,]/g, '').toLocaleUpperCase('es-AR');
      }
      grupo = { clave, etiqueta, sinLeer: [], leidas: [] };
      grupos.set(clave, grupo);
    }
    if (notificacion.leida) grupo.leidas.push(notificacion);
    else grupo.sinLeer.push(notificacion);
  }

  return [...grupos.values()];
}

/** Filtra por estado de lectura sin mutar ni reordenar la bandeja original. */
export function filtrarNotificacionesPorEstado(
  notificaciones: NotificacionDto[],
  filtro: FiltroNotificaciones,
): NotificacionDto[] {
  if (filtro === 'sin-leer') return notificaciones.filter(notificacion => !notificacion.leida);
  if (filtro === 'leidas') return notificaciones.filter(notificacion => Boolean(notificacion.leida));
  return notificaciones;
}


/** Normaliza acentos y mayúsculas para que la búsqueda sea natural en español. */
function normalizarTextoBusqueda(valor: string): string {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR').trim();
}

/** Busca por remitente, título, texto y categoría sin alterar la lista original. */
export function buscarNotificaciones(notificaciones: NotificacionDto[], consulta: string): NotificacionDto[] {
  const termino = normalizarTextoBusqueda(consulta);
  if (!termino) return notificaciones;
  return notificaciones.filter(notificacion => {
    const contenido = [
      notificacion.titulo,
      notificacion.cuerpo,
      notificacion.actor_nombre ?? '',
      notificacion.vista_previa ?? '',
      notificacion.tipo,
      notificacion.referencia_tipo,
    ].join(' ');
    return normalizarTextoBusqueda(contenido).includes(termino);
  });
}
