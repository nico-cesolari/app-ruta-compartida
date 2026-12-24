// Archivo: mobile/src/core/utils/MensajeAlertaRutaWhatsapp.ts
/** Construye el texto de WhatsApp de una alerta, sin efectos secundarios. */

export interface DatosMensajeAlertaWhatsapp {
  origin: string;
  destination: string;
  event?: string | null;
  date: string;
  time?: string | null;
  seats: number;
  link: string;
}

const DIAS_ABREVIADOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;

function normalizarTexto(valor: string): string {
  return valor.trim().replace(/\s+/g, ' ');
}

/** Quita provincia/sufijos administrativos y conserva las tildes de la localidad. */
function localidadVisible(valor: string): string {
  const localidad = normalizarTexto(valor).split(/\s*[,;|·]\s*/u)[0] ?? '';
  if (!localidad) return 'A confirmar';
  return localidad.charAt(0).toLocaleUpperCase('es-AR') + localidad.slice(1);
}

/** Interpreta AAAA-MM-DD como fecha local para no desplazarla por UTC. */
function fechaLocal(valor: string): Date | null {
  const texto = normalizarTexto(valor);
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);

  if (coincidencia) {
    const anio = Number(coincidencia[1]);
    const mes = Number(coincidencia[2]);
    const dia = Number(coincidencia[3]);
    const fecha = new Date(anio, mes - 1, dia);

    return fecha.getFullYear() === anio
      && fecha.getMonth() === mes - 1
      && fecha.getDate() === dia
      ? fecha
      : null;
  }

  const fecha = new Date(texto);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function fechaAbreviada(valor: string): string {
  const fecha = fechaLocal(valor);
  if (!fecha) return 'Fecha a confirmar';

  const dia = DIAS_ABREVIADOS[fecha.getDay()];
  const numeroDia = String(fecha.getDate()).padStart(2, '0');
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');

  return `${dia} ${numeroDia}/${mes}`;
}

function linkConReferenciaWhatsapp(valor: string): string {
  const link = valor.trim();

  if (!link) return 'LINK_PENDIENTE';
  if (/(?:\?|&)ref=wa(?:&|$)/u.test(link)) return link;

  return `${link}${link.includes('?') ? '&' : '?'}ref=wa`;
}

/**
 * Devuelve el mensaje solicitado. No consulta APIs ni accede al portapapeles,
 * por lo que su resultado es determinista y fácil de probar.
 */
export function buildWhatsAppMessage(datos: DatosMensajeAlertaWhatsapp): string {
  const origen = localidadVisible(datos.origin);
  const destino = localidadVisible(datos.destination);
  const evento = datos.event ? normalizarTexto(datos.event) : '';

  const asientos = Number.isFinite(datos.seats)
    ? Math.max(1, Math.min(4, Math.floor(datos.seats)))
    : 1;

  const hora = datos.time?.trim() ?? '';
  const fecha = `${fechaAbreviada(datos.date)}${hora ? ` · ${hora}` : ''}`;

  const ruta = `🚗 ${origen} → ${destino}`;

  return [
    '*BUSCO VIAJE*',
    ruta,
    ...(evento ? [`🎟️ ${evento}`] : []),
    `📅 ${fecha}`,
    `💺 ${asientos} ${asientos === 1 ? 'lugar' : 'lugares'}`,
    `Publica tu viaje acá 👉 ${linkConReferenciaWhatsapp(datos.link)}`,
  ].join('\n');
}