import { formatearImporte } from './moneda';

/**
 * Archivo: mobile/src/core/utils/formato.ts
 * Responsabilidad: Abstrae capacidad transversal («formato»).
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: esconder SDK concretos detrás de contratos.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
/**
 * Formatea un importe con su adapter. Si la app todavía no registra esa
 * moneda, muestra número + código ISO (sin inventar símbolo ni asumir ARS).
 */
export function formatearPrecio(
  valor: number,
  monedaCodigo: string = 'ARS',
  decimalesFallback: number = 2,
): string {
  const codigo = String(monedaCodigo || 'ARS').trim().toUpperCase() || 'ARS';
  try {
    return formatearImporte(valor, codigo);
  } catch {
    const decimales = Number.isInteger(decimalesFallback)
      && decimalesFallback >= 0
      && decimalesFallback <= 4
      ? decimalesFallback
      : 2;
    const importe = Number.isFinite(valor) ? valor : 0;
    const numero = new Intl.NumberFormat('es-AR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: decimales,
    }).format(importe);
    return numero + ' ' + codigo;
  }
}

/** Formatea una fecha de viaje en español rioplatense, calendario de Córdoba y reloj 24 h.
 * Ejemplos: "Hoy · 21:27", "Mañana · 09:00", "Jue 3 dic · 21:27".
 */
export function formatearFechaHoraRuta(valor: string | Date, referencia: Date = new Date()): string {
  const fecha = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(fecha.getTime()) || Number.isNaN(referencia.getTime())) return 'Fecha a confirmar';

  const zona = 'America/Argentina/Cordoba';
  const partesDia = (instante: Date) => new Intl.DateTimeFormat('en-US', {
    timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(instante);
  const clave = (instante: Date) => {
    const partes = partesDia(instante);
    const valorParte = (tipo: string) => partes.find(parte => parte.type === tipo)?.value ?? '';
    return valorParte('year') + '-' + valorParte('month') + '-' + valorParte('day');
  };
  const hoy = clave(referencia);
  const [anio, mes, dia] = hoy.split('-').map(Number);
  const manana = new Date(Date.UTC(anio, mes - 1, dia + 1)).toISOString().slice(0, 10);
  const hora = fecha.toLocaleTimeString('es-AR', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zona,
  });
  const diaFecha = clave(fecha);
  if (diaFecha === hoy) return 'Hoy · ' + hora;
  if (diaFecha === manana) return 'Mañana · ' + hora;

  const etiquetaDia = fecha.toLocaleDateString('es-AR', {
    weekday: 'short', day: 'numeric', month: 'short', timeZone: zona,
  }).replace(/[.,]/g, '');
  const capitalizada = etiquetaDia.charAt(0).toLocaleUpperCase('es-AR') + etiquetaDia.slice(1);
  return capitalizada + ' · ' + hora;
}

/** Timestamp de backend en segundos, usando el mismo formato Córdoba/24 h que los viajes. */
export function formatearFecha(segundos: number, referencia: Date = new Date()): string {
  if (!Number.isFinite(segundos)) return 'Fecha a confirmar';
  return formatearFechaHoraRuta(new Date(segundos * 1000), referencia);
}


/** Fecha de calendario actual en la zona horaria local del dispositivo (YYYY-MM-DD). */
export function fechaLocalISO(fecha: Date = new Date()): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/**
 * Interpreta fechas civiles como calendario local y timestamps como instantes.
 * Una fecha YYYY-MM-DD no tiene zona horaria y no debe convertirse desde UTC.
 */
export function interpretarFechaCalendarioLocal(valor?: string | null): Date | null {
  if (!valor?.trim()) return null;
  const texto = valor.trim();
  const fechaCivil = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);

  if (fechaCivil) {
    const anio = Number(fechaCivil[1]);
    const mes = Number(fechaCivil[2]);
    const dia = Number(fechaCivil[3]);
    const fecha = new Date(anio, mes - 1, dia);
    if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes - 1 || fecha.getDate() !== dia) return null;
    return fecha;
  }

  const instante = new Date(texto);
  return Number.isNaN(instante.getTime()) ? null : instante;
}

/** Devuelve el día del evento en calendario local para filtros YYYY-MM-DD. */
export function fechaEventoCalendarioISO(valor?: string | null): string | null {
  const fecha = interpretarFechaCalendarioLocal(valor);
  return fecha ? fechaLocalISO(fecha) : null;
}

/** Un evento sin fecha válida no se oculta silenciosamente; se muestra sin filtrar por fecha. */
export function eventoVigenteEnFechaLocal(
  fechaInicio?: string | null,
  referencia: Date = new Date(),
): boolean {
  const dia = fechaEventoCalendarioISO(fechaInicio);
  return dia === null || dia >= fechaLocalISO(referencia);
}

/** Formatea minutos en una etiqueta breve y consistente para toda la interfaz. */
export function formatearDuracion(minutos: number): string {
  const valor = Math.max(1, Math.round(Number.isFinite(minutos) ? minutos : 0));
  const horas = Math.floor(valor / 60);
  const resto = valor % 60;
  if (horas > 0 && resto > 0) return `${horas} h ${resto} min`;
  if (horas > 0) return `${horas} h`;
  return `${resto} min`;
}
