// Archivo: mobile/src/presentation/utils/SolicitudesViaje.utils.ts
import Constants from 'expo-constants';
import type { LocalidadArgentina } from '../../modules/localidades';
import { crearUrlCortaViajeCompartido } from '../../core/utils/enlacesViajesCompartidos';
/**
 * Funciones puras para presentar y filtrar los pedidos de viaje.
 * No dependen de React, la API ni el estado de navegación.
 */

/** Compara origen y destino ignorando mayúsculas, espacios y tildes. */
export function coincideBusquedaSolicitud(
  origen: string | null | undefined,
  destino: string | null | undefined,
  consulta: string,
): boolean {
  const normalizar = (valor: string | null | undefined) => String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  const termino = normalizar(consulta);
  if (!termino) return true;

  return normalizar(origen).includes(termino)
    || normalizar(destino).includes(termino);
}

/** Resumen de alertas que comparten el mismo recorrido y sentido. */
export interface ResumenRutaSolicitud {
  origen: string;
  destino: string;
  cantidad: number;
}

/** Agrupa alertas por origen y destino, ignorando diferencias de tildes, mayúsculas y espacios. */
export function agruparSolicitudesPorRuta<T extends {
  origen?: string | null;
  destino?: string | null;
}>(solicitudes: T[]): ResumenRutaSolicitud[] {
  const normalizar = (valor: string) => valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-AR')
    .trim()
    .replace(/\s+/g, ' ');
  const grupos = new Map<string, ResumenRutaSolicitud>();

  for (const solicitud of solicitudes) {
    const origen = String(solicitud.origen ?? '').trim().replace(/\s+/g, ' ');
    const destino = String(solicitud.destino ?? '').trim().replace(/\s+/g, ' ');
    if (!origen || !destino) continue;

    const clave = JSON.stringify([normalizar(origen), normalizar(destino)]);
    const existente = grupos.get(clave);
    if (existente) existente.cantidad += 1;
    else grupos.set(clave, { origen, destino, cantidad: 1 });
  }

  return [...grupos.values()].sort((a, b) =>
    b.cantidad - a.cantidad
    || a.origen.localeCompare(b.origen, 'es-AR')
    || a.destino.localeCompare(b.destino, 'es-AR'),
  );
}

export interface AlertaAgrupable {
  id: string;
  origen?: string | null;
  destino?: string | null;
  fecha_salida?: string | null;
  hora_salida?: string | null;
  cantidad_pasajeros?: number | null;
  creado?: string | null;
  pasajero_nombre?: string | null;
  evento_id?: string | null;
  evento_nombre?: string | null;
  evento_ubicacion?: string | null;
}

export interface HorarioSolicitado {
  hora: string;
  cantidad: number;
}

export interface DiaSolicitado {
  fecha: string;
  cantidad: number;
  horarios: HorarioSolicitado[];
}

export interface GrupoAlertasDemanda<T extends AlertaAgrupable> {
  clave: string;
  tipo: 'localidad' | 'evento';
  origen: string;
  destino: string;
  eventoNombre: string | null;
  eventoUbicacion: string | null;
  cantidadAlertas: number;
  cantidadPasajeros: number;
  ultimaSolicitud: number;
  diasSolicitados: DiaSolicitado[];
  /** Solicitudes individuales ordenadas por creación, de la más reciente a la más antigua. */
  alertas: T[];
}

function normalizarClaveAlerta(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-AR')
    .trim()
    .replace(/\s+/g, ' ');
}

function localidadDeAlerta(valor: string | null | undefined): string {
  return String(valor ?? '').split(',')[0].trim().replace(/\s+/g, ' ');
}

/** Devuelve el día de salida en la zona horaria de Córdoba sin desplazar fechas locales. */
export function fechaLocalAlerta(valor: string | null | undefined): string {
  const texto = String(valor ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/u.test(texto)) return texto;
  const fecha = new Date(texto);
  if (Number.isNaN(fecha.getTime())) return '';
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Cordoba',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha);
  const anio = partes.find(parte => parte.type === 'year')?.value ?? '';
  const mes = partes.find(parte => parte.type === 'month')?.value ?? '';
  const dia = partes.find(parte => parte.type === 'day')?.value ?? '';
  return anio && mes && dia ? `${anio}-${mes}-${dia}` : '';
}

/** Filtra por localidad/evento y por fecha de salida, con extremos inclusivos. */
export function filtrarAlertasPorBusquedaYFecha<T extends AlertaAgrupable>(
  alertas: T[],
  consulta: string,
  desde = '',
  hasta = '',
): T[] {
  const termino = normalizarClaveAlerta(consulta);
  return alertas.filter(alerta => {
    const texto = normalizarClaveAlerta([
      alerta.origen,
      alerta.destino,
      alerta.evento_nombre,
      alerta.evento_ubicacion,
    ].filter(Boolean).join(' '));
    if (termino && !texto.includes(termino)) return false;

    if (!desde && !hasta) return true;
    const fecha = fechaLocalAlerta(alerta.fecha_salida);
    if (!fecha) return false;
    if (desde && fecha < desde) return false;
    if (hasta && fecha > hasta) return false;
    return true;
  });
}

/** Agrupa recorridos y eventos; prioriza los que concentran más alertas. */
export function agruparAlertasPorDemanda<T extends AlertaAgrupable>(
  alertas: T[],
): GrupoAlertasDemanda<T>[] {
  type GrupoTemporal = {
    clave: string;
    tipo: 'localidad' | 'evento';
    origen: string;
    destino: string;
    eventoNombre: string | null;
    eventoUbicacion: string | null;
    cantidadPasajeros: number;
    ultimaSolicitud: number;
    alertas: T[];
    dias: Map<string, { cantidad: number; horarios: Map<string, number> }>;
  };

  const grupos = new Map<string, GrupoTemporal>();
  for (const alerta of alertas) {
    const origen = localidadDeAlerta(alerta.origen);
    const destino = localidadDeAlerta(alerta.destino);
    if (!origen || !destino) continue;

    const eventoNombre = String(alerta.evento_nombre ?? '').trim() || null;
    const eventoUbicacion = String(alerta.evento_ubicacion ?? '').trim() || null;
    const eventoId = String(alerta.evento_id ?? '').trim();
    const esEvento = Boolean(eventoId || eventoNombre);
    // Mantiene un destino-evento separado por recorrido: cada tarjeta representa
    // un único trayecto y no mezcla localidades de origen distintas.
    const claveEvento = eventoId || normalizarClaveAlerta(eventoNombre ?? '');
    const claveRuta = [
      normalizarClaveAlerta(origen),
      normalizarClaveAlerta(destino),
    ].join('→');
    const clave = `${esEvento ? 'evento' : 'localidad'}:${claveEvento}:${claveRuta}`;

    let grupo = grupos.get(clave);
    if (!grupo) {
      grupo = {
        clave,
        tipo: esEvento ? 'evento' : 'localidad',
        origen,
        destino,
        eventoNombre,
        eventoUbicacion,
        cantidadPasajeros: 0,
        ultimaSolicitud: 0,
        alertas: [],
        dias: new Map(),
      };
      grupos.set(clave, grupo);
    }

    grupo.alertas.push(alerta);
    grupo.cantidadPasajeros += Math.max(1, Math.floor(Number(alerta.cantidad_pasajeros) || 1));
    const creada = Date.parse(String(alerta.creado ?? ''));
    if (Number.isFinite(creada)) grupo.ultimaSolicitud = Math.max(grupo.ultimaSolicitud, creada);

    const dia = fechaLocalAlerta(alerta.fecha_salida);
    if (dia) {
      let resumenDia = grupo.dias.get(dia);
      if (!resumenDia) {
        resumenDia = { cantidad: 0, horarios: new Map() };
        grupo.dias.set(dia, resumenDia);
      }
      resumenDia.cantidad += 1;
      const hora = String(alerta.hora_salida ?? '').trim() || 'Sin horario';
      resumenDia.horarios.set(hora, (resumenDia.horarios.get(hora) ?? 0) + 1);
    }
  }

  return [...grupos.values()].map(grupo => {
    const alertasOrdenadas = [...grupo.alertas].sort((a, b) => {
      const fechaA = Date.parse(String(a.creado ?? ''));
      const fechaB = Date.parse(String(b.creado ?? ''));
      const instanteA = Number.isFinite(fechaA) ? fechaA : 0;
      const instanteB = Number.isFinite(fechaB) ? fechaB : 0;
      return instanteB - instanteA || String(b.id).localeCompare(String(a.id), 'es-AR');
    });
    const diasSolicitados: DiaSolicitado[] = [...grupo.dias.entries()]
      .map(([fecha, resumen]) => ({
        fecha,
        cantidad: resumen.cantidad,
        horarios: [...resumen.horarios.entries()]
          .map(([hora, cantidad]) => ({ hora, cantidad }))
          .sort((a, b) => b.cantidad - a.cantidad || a.hora.localeCompare(b.hora, 'es-AR')),
      }))
      .sort((a, b) => b.cantidad - a.cantidad || a.fecha.localeCompare(b.fecha));

    return {
      clave: grupo.clave,
      tipo: grupo.tipo,
      origen: grupo.origen,
      destino: grupo.destino,
      eventoNombre: grupo.eventoNombre,
      eventoUbicacion: grupo.eventoUbicacion,
      cantidadAlertas: grupo.alertas.length,
      cantidadPasajeros: grupo.cantidadPasajeros,
      ultimaSolicitud: grupo.ultimaSolicitud,
      diasSolicitados,
      alertas: alertasOrdenadas,
    };
  }).sort((a, b) =>
    b.cantidadAlertas - a.cantidadAlertas
    || b.ultimaSolicitud - a.ultimaSolicitud
    || a.origen.localeCompare(b.origen, 'es-AR')
    || a.destino.localeCompare(b.destino, 'es-AR'),
  );
}

/** Resume la salida con referencias relativas cuando corresponde. */
export function fechaSalidaSolicitud(valor: string, ahora = new Date()): string {
  const texto = String(valor ?? '').trim();
  // YYYY-MM-DD representa una fecha local, no un instante UTC.
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  const fecha = soloFecha
    ? new Date(Number(soloFecha[1]), Number(soloFecha[2]) - 1, Number(soloFecha[3]), 12)
    : new Date(texto);
  if (Number.isNaN(fecha.getTime())) return 'Fecha y horario a confirmar';

  const hora = soloFecha ? '' : fecha.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const sufijoHora = hora ? ' · ' + hora : '';
  const mismoDia = fecha.getFullYear() === ahora.getFullYear()
    && fecha.getMonth() === ahora.getMonth()
    && fecha.getDate() === ahora.getDate();
  if (mismoDia) return 'Hoy' + sufijoHora;

  const manana = new Date(ahora);
  manana.setDate(manana.getDate() + 1);
  const diaSiguiente = fecha.getFullYear() === manana.getFullYear()
    && fecha.getMonth() === manana.getMonth()
    && fecha.getDate() === manana.getDate();
  if (diaSiguiente) return 'Mañana' + sufijoHora;

  const dia = fecha.toLocaleDateString('es-AR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).replace(/[.,]/g, '');
  return dia + sufijoHora;
}


/** Helpers compartidos de fechas, presentación y enlaces de alertas. */
export function partesFechaCordoba(valor: string): {
  year: string;
  month: string;
  day: string;
} {
  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return { year: '', month: '', day: '' };
  }

  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Cordoba',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha);

  return {
    year: partes.find(parte => parte.type === 'year')?.value ?? '',
    month: partes.find(parte => parte.type === 'month')?.value ?? '',
    day: partes.find(parte => parte.type === 'day')?.value ?? '',
  };
}

export function fechaActualCordoba(): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Cordoba',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const anio = partes.find(parte => parte.type === 'year')?.value ?? '';
  const mes = partes.find(parte => parte.type === 'month')?.value ?? '';
  const dia = partes.find(parte => parte.type === 'day')?.value ?? '';

  return anio && mes && dia ? `${anio}-${mes}-${dia}` : '';
}

export function fechaDeAlerta(valor: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/u.test(valor)) {
    const [anio, mes, dia] = valor.split('-').map(Number);

    return new Date(anio, mes - 1, dia).toLocaleDateString('es-AR', {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).replace(/\./g, '');
  }

  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return 'Fecha a confirmar';
  }

  return fecha.toLocaleDateString('es-AR', {
    timeZone: 'America/Argentina/Cordoba',
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).replace(/\./g, '');
}

export function fechaSoloDia(valor: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/u.test(valor)) {
    return valor;
  }

  const partes = partesFechaCordoba(valor);

  return partes.year && partes.month && partes.day
    ? `${partes.year}-${partes.month}-${partes.day}`
    : '';
}

export function localidadParaRepetir(valor: string): LocalidadArgentina {
  const partes = valor.split(',').map(parte => parte.trim()).filter(Boolean);
  const nombre = partes[0] ?? valor;

  return {
    id: `alerta-repetida-${valor}`,
    nombre,
    provincia: partes.slice(1).join(', '),
    etiqueta: valor,
  };
}

/** TODO: conectar /v/{codigo} con el resolver público y el deep link de alertas. */
export function enlaceAlerta(codigo: string | null | undefined): string {
  const config = Constants.expoConfig?.extra?.appLinks as {
    domain?: string;
  } | undefined;

  const dominio = config?.domain?.trim() || 'ruta-compartida.onrender.com';
  const identificador = codigo?.trim() || 'CODIGO_PENDIENTE';

  return crearUrlCortaViajeCompartido(dominio, identificador)
    ?? `https://ruta-compartida.onrender.com/v/${encodeURIComponent(identificador)}?ref=wa`;
}

export function etiquetaEstado(estado: string, vencida: boolean): string {
  if (estado === 'cancelada') return 'Cancelada';
  if (estado === 'vencida' || estado === 'cerrada' || vencida) return 'Vencida';

  return 'Buscando conductor';
}

export function estadoVisual(
  estado: string,
  vencida: boolean,
): 'activa' | 'cancelada' | 'vencida' {
  if (estado === 'cancelada') return 'cancelada';
  if (estado === 'vencida' || estado === 'cerrada' || vencida) return 'vencida';

  return 'activa';
}

export function fechaParaSelectorHora(hora: string): Date {
  const valor = new Date();
  const [horas, minutos] = hora.split(':').map(Number);

  if (Number.isInteger(horas) && Number.isInteger(minutos)) {
    valor.setHours(horas, minutos, 0, 0);
  }

  return valor;
}

export function fechaDesdeClave(valor: string): Date {
  const [anio, mes, dia] = valor.split('-').map(Number);

  return new Date(anio, mes - 1, dia, 12, 0, 0, 0);
}

export function claveDesdeFecha(valor: Date): string {
  const anio = valor.getFullYear();
  const mes = String(valor.getMonth() + 1).padStart(2, '0');
  const dia = String(valor.getDate()).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
}

export function etiquetaFechaFiltro(valor: string): string {
  if (!valor) return 'Cualquier fecha';

  return fechaDesdeClave(valor).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).replace(/[.,]/g, '');
}

export function etiquetaDiaDemanda(valor: string): string {
  return fechaDesdeClave(valor).toLocaleDateString('es-AR', {
    timeZone: 'America/Argentina/Cordoba',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).replace(/[.,]/g, '');
}

export function fechaCreacionAlerta(valor?: string | null): string {
  if (!valor) return 'Fecha de solicitud no disponible';

  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return 'Fecha de solicitud no disponible';
  }

  return new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Cordoba',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(fecha).replace(/[.,]/g, '');
}

