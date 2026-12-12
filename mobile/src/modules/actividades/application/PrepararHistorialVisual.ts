// Archivo: mobile/src/modules/actividades/application/PrepararHistorialVisual.ts
/** Prepara el historial visual sin mutar ni modificar los registros recibidos. */
export type FiltroHistorialActividad = 'todas' | 'reservas' | 'viajes' | 'cancelaciones';
export type CategoriaHistorialActividad = 'reserva' | 'viaje' | 'cancelacion' | 'otra';

export interface RegistroHistorialActividad {
  id: string;
  tipo: string;
  creado: string;
}

export interface GrupoHistorialActividad<T extends RegistroHistorialActividad> {
  clave: string;
  titulo: string;
  actividades: T[];
}

/** Convierte los tipos del servidor en categorías visuales estables. */
export function categorizarActividad(tipo: string): CategoriaHistorialActividad {
  const normalizado = tipo.toLocaleLowerCase('es-AR');
  if (normalizado.includes('cancel') || normalizado.includes('rechaz')) return 'cancelacion';
  if (normalizado.includes('reserva') || normalizado.includes('solicitud')) return 'reserva';
  if (normalizado.includes('viaje') || normalizado.includes('public')) return 'viaje';
  return 'otra';
}

/** Filtra por categoría y conserva el orden original hasta agrupar el historial. */
export function filtrarHistorialActividad<T extends RegistroHistorialActividad>(
  actividades: readonly T[],
  filtro: FiltroHistorialActividad,
): T[] {
  if (filtro === 'todas') return [...actividades];
  const categoriaPorFiltro: Record<Exclude<FiltroHistorialActividad, 'todas'>, CategoriaHistorialActividad> = {
    reservas: 'reserva',
    viajes: 'viaje',
    cancelaciones: 'cancelacion',
  };
  const categoria = categoriaPorFiltro[filtro];
  return actividades.filter(actividad => categorizarActividad(actividad.tipo) === categoria);
}

function claveFecha(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function etiquetaFecha(fecha: Date, ahora: Date): string {
  const diaFecha = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()).getTime();
  const diaActual = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime();
  const diferencia = Math.round((diaActual - diaFecha) / 86_400_000);
  if (diferencia === 0) return 'Hoy';
  if (diferencia === 1) return 'Ayer';

  const incluirAnio = fecha.getFullYear() !== ahora.getFullYear();
  const etiqueta = fecha.toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(incluirAnio ? { year: 'numeric' as const } : {}),
  });
  return etiqueta.charAt(0).toLocaleUpperCase('es-AR') + etiqueta.slice(1);
}

/** Ordena de más reciente a más antigua y agrupa por día local de Argentina/dispositivo. */
export function agruparHistorialActividad<T extends RegistroHistorialActividad>(
  actividades: readonly T[],
  ahora: Date = new Date(),
): GrupoHistorialActividad<T>[] {
  const ordenadas = [...actividades].sort((a, b) => {
    const fechaA = Date.parse(a.creado);
    const fechaB = Date.parse(b.creado);
    if (!Number.isFinite(fechaA)) return Number.isFinite(fechaB) ? 1 : 0;
    if (!Number.isFinite(fechaB)) return -1;
    return fechaB - fechaA;
  });

  const grupos = new Map<string, GrupoHistorialActividad<T>>();
  for (const actividad of ordenadas) {
    const fecha = new Date(actividad.creado);
    const valida = Number.isFinite(fecha.getTime());
    const clave = valida ? claveFecha(fecha) : 'sin-fecha';
    let grupo = grupos.get(clave);
    if (!grupo) {
      grupo = {
        clave,
        titulo: valida ? etiquetaFecha(fecha, ahora) : 'Fecha no disponible',
        actividades: [],
      };
      grupos.set(clave, grupo);
    }
    grupo.actividades.push(actividad);
  }
  return [...grupos.values()];
}
