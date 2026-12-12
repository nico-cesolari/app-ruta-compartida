// Archivo: mobile/src/core/utils/MensajeCompartirViajeWhatsapp.ts
import { formatearPrecio } from './formato';

export type RolCompartidorWhatsapp = 'pasajero' | 'conductor';

export interface DatosAlertaWhatsapp {
  origen: string;
  destino: string;
  fecha: string;
  eventoNombre?: string | null;
}

export interface DatosViajeWhatsapp {
  id: string;
  rol: RolCompartidorWhatsapp;
  origen: string;
  destino: string;
  fechaSalida: string;
  lugaresDisponibles: number;
  precioPorLugar: number;
  monedaCodigo?: string;
  monedaDecimales?: number;
  eventoNombre?: string | null;
}

function textoSeguro(valor: string, fallback: string): string {
  const limpio = valor.trim().replace(/\s+/g, ' ');
  return limpio || fallback;
}

/** Normaliza y deduplica los nombres de eventos asociados a los extremos de una ruta. */
export function combinarNombresEventosWhatsapp(
  ...nombres: Array<string | null | undefined>
): string | null {
  const unicos = [...new Set(nombres
    .filter((nombre): nombre is string => typeof nombre === 'string')
    .map(nombre => nombre.trim().replace(/\s+/g, ' '))
    .filter(Boolean))];
  return unicos.length > 0 ? unicos.join(' · ') : null;
}

function lineaEventoWhatsapp(eventoNombre?: string | null): string | null {
  const nombre = eventoNombre?.trim().replace(/\s+/g, ' ') ?? '';
  return nombre ? `🎟️ Evento: ${nombre}` : null;
}

/** Formato breve argentino: "Vie 12/12 · 07:30", usando siempre la zona horaria de Córdoba. */
export function fechaSalidaWhatsapp(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Fecha a confirmar';
  const partes = new Intl.DateTimeFormat('es-AR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/Argentina/Cordoba',
  }).formatToParts(fecha);
  const obtener = (tipo: string) => partes.find(parte => parte.type === tipo)?.value ?? '';
  const dia = obtener('weekday').replace(/[.\s]/g, '');
  const diaCapitalizado = dia ? dia[0].toLocaleUpperCase('es-AR') + dia.slice(1) : '';
  const hora = obtener('hour');
  const minuto = obtener('minute');
  if (!obtener('day') || !obtener('month') || !hora || !minuto) return 'Fecha a confirmar';
  return `${diaCapitalizado} ${obtener('day')}/${obtener('month')} · ${hora}:${minuto}`;
}

/** Construye el texto con formato de WhatsApp, respetando su sintaxis para negrita. */
export function construirMensajeWhatsappViaje(viaje: DatosViajeWhatsapp, url: string): string {
  const origen = textoSeguro(viaje.origen, 'Origen a confirmar');
  const destino = textoSeguro(viaje.destino, 'Destino a confirmar');
  const lugares = Number.isFinite(viaje.lugaresDisponibles)
    ? Math.max(0, Math.floor(viaje.lugaresDisponibles)) : 0;
  const precio = Number.isFinite(viaje.precioPorLugar)
    ? Math.max(0, viaje.precioPorLugar) : 0;
  const precioFormateado = formatearPrecio(
    precio, viaje.monedaCodigo ?? 'ARS', viaje.monedaDecimales ?? 0,
  ).replace(/\u00a0/g, ' ').replace(/^([\p{Sc}])\s+/u, '$1');
  const titulo = viaje.rol === 'conductor' ? 'VIAJO' : 'Mirá este viaje';
  const lineaEvento = lineaEventoWhatsapp(viaje.eventoNombre);
  return [
    `*${titulo}*`,
    `🚗 *${origen} → ${destino}*`,
    `📅 ${fechaSalidaWhatsapp(viaje.fechaSalida)}`,
    ...(lineaEvento ? [lineaEvento] : []),
    `💺 ${lugares} ${lugares === 1 ? 'lugar' : 'lugares'} · ${precioFormateado} c/u`,
    'Conocé los detalles y reservá en Ruta Compartida:',
    url,
  ].join('\n');
}

/** Construye un mensaje para difundir una alerta y atraer conductores al recorrido. */
export function construirMensajeWhatsappAlerta(alerta: DatosAlertaWhatsapp, url: string): string {
  const origen = textoSeguro(alerta.origen, 'Origen a confirmar');
  const destino = textoSeguro(alerta.destino, 'Destino a confirmar');
  const fecha = textoSeguro(alerta.fecha, 'Fecha y hora a confirmar');
  const lineaEvento = lineaEventoWhatsapp(alerta.eventoNombre);
  return [
    '*BUSCO VIAJE*',
    `🚗 ${origen} → ${destino}`,
    `📅 ${fecha}`,
    ...(lineaEvento ? [lineaEvento] : []),
    '',
    '¿Vas para ese lado? Sumate como conductor y compartí tu recorrido.',
    `Publicá tu viaje en Ruta Compartida 👉 ${url}`,
  ].join('\n');
}

/** Enlace a la página pública y a su sección de acceso anticipado para futuros conductores. */
export function crearUrlInvitacionConductoresWhatsapp(dominio: string): string | null {
  const host = dominio.trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .replace(/\/$/, '');
  if (!host || !/^[a-z0-9.-]+$/i.test(host)) return null;
  return `https://${host}/#acceso-anticipado`;
}

/** URL universal que deja el mensaje escrito en el compositor de WhatsApp. */
export function crearUrlWhatsappViaje(mensaje: string): string {
  return `https://wa.me/?text=${encodeURIComponent(mensaje)}`;
}
