// Archivo: mobile/src/presentation/utils/CentroOperacionesViaje.utils.ts
import type { SolicitudDto } from '../../modules/reservas';
import type { PackageRequest } from '../../modules/paquetes';

/** Reglas puras para resumir y clasificar la operación de un viaje del conductor. */

export type EtapaOperativaViaje =
  | 'programado'
  | 'listo_para_salir'
  | 'en_curso'
  | 'finalizado'
  | 'cancelado';

interface SolicitudOperativa {
  estado: string;
  cantidad_asientos?: number | null;
}

interface EnvioOperativo {
  estado: string;
}

interface SolicitudComprometida extends SolicitudOperativa {
  precio_por_asiento?: number | null;
}

export interface CobroConfirmadoOperativo {
  estado_pago?: 'pagado' | 'reintegrado' | 'pendiente';
  importe: number;
  moneda_codigo?: string | null;
  moneda_decimales?: number | null;
}

export interface PagoQrAsientoOperativo {
  solicitud_id: string;
  asiento_numero: number;
  estado: string;
  creado_en: string;
  expira_en?: number | null;
}

export interface ResumenCobroPorMoneda {
  moneda_codigo: string;
  moneda_decimales: number;
  total: number;
  cantidad: number;
}

/** Agrupa solo acreditaciones reales y conserva cada moneda sin conversiones implícitas. */
export function resumirCobrosPorMoneda(
  cobros: readonly CobroConfirmadoOperativo[],
  monedaPredeterminada = 'ARS',
): ResumenCobroPorMoneda[] {
  const predeterminada = String(monedaPredeterminada || 'ARS').trim().toUpperCase() || 'ARS';
  const grupos = new Map<string, ResumenCobroPorMoneda>();

  cobros.forEach(cobro => {
    if (cobro.estado_pago !== 'pagado') return;
    const codigo = String(cobro.moneda_codigo || predeterminada).trim().toUpperCase() || predeterminada;
    const decimalesInformados = cobro.moneda_decimales;
    const decimales = typeof decimalesInformados === 'number'
      && Number.isInteger(decimalesInformados)
      ? Math.max(0, Math.min(4, decimalesInformados))
      : 2;
    const importe = Number(cobro.importe);
    if (!Number.isFinite(importe) || importe <= 0) return;

    const grupo = grupos.get(codigo) ?? {
      moneda_codigo: codigo,
      moneda_decimales: decimales,
      total: 0,
      cantidad: 0,
    };
    grupo.moneda_decimales = Math.max(grupo.moneda_decimales, decimales);
    grupo.total += importe;
    grupo.cantidad += 1;
    grupos.set(codigo, grupo);
  });

  return Array.from(grupos.values())
    .map(grupo => {
      const factor = 10 ** grupo.moneda_decimales;
      return {
        ...grupo,
        total: Math.round((grupo.total + Number.EPSILON) * factor) / factor,
      };
    })
    .sort((a, b) => a.moneda_codigo.localeCompare(b.moneda_codigo));
}

/**
 * Indexa el último intento de QR de cada asiento.
 * La API ordena por fecha descendente; también comparamos fechas para que
 * un adaptador que cambie ese orden no restaure el estado de un QR antiguo.
 */
export function indexarPagosQrPorAsiento(
  pagos: readonly PagoQrAsientoOperativo[],
): Map<string, PagoQrAsientoOperativo> {
  const resultado = new Map<string, PagoQrAsientoOperativo>();
  pagos.forEach(pago => {
    if (
      !pago.solicitud_id
      || !Number.isSafeInteger(pago.asiento_numero)
      || pago.asiento_numero < 1
    ) return;
    const clave = `${pago.solicitud_id}:${pago.asiento_numero}`;
    const existente = resultado.get(clave);
    if (!existente) {
      resultado.set(clave, pago);
      return;
    }
    const fechaNueva = Date.parse(pago.creado_en);
    const fechaExistente = Date.parse(existente.creado_en);
    if (
      Number.isFinite(fechaNueva)
      && (!Number.isFinite(fechaExistente) || fechaNueva > fechaExistente)
    ) {
      resultado.set(clave, pago);
    }
  });
  return resultado;
}

/** Describe el intento QR sin confundir su estado con una acreditación en el ledger. */
export function textoEstadoPagoQr(
  pago: PagoQrAsientoOperativo,
  ahoraMs = Date.now(),
): string {
  if (pago.estado === 'creando') return 'Preparando QR de Mercado Pago';
  if (pago.estado === 'pendiente') {
    const expiraEnMs = Number(pago.expira_en) * 1000;
    return Number.isFinite(expiraEnMs) && expiraEnMs > 0 && expiraEnMs <= ahoraMs
      ? 'QR vencido · actualizá la conciliación'
      : 'QR de Mercado Pago pendiente de pago';
  }
  if (pago.estado === 'pagado') return 'Pago QR procesado · actualizá el libro antes de registrar otro cobro';
  if (pago.estado === 'cancelado') return 'QR cancelado';
  if (pago.estado === 'vencido') return 'QR vencido';
  if (pago.estado === 'reintegrado') return 'Pago QR reintegrado';
  if (pago.estado === 'pago_duplicado') {
    return 'Pago QR duplicado · requiere revisión, no registres otro cobro';
  }
  if (pago.estado === 'requiere_revision') {
    return 'Pago QR requiere revisión · no registres otro cobro hasta verificarlo';
  }
  return 'Estado del QR sin reconocer · revisar conciliación';
}

/** Suma únicamente pagos acreditados; no adelanta importes pendientes ni reintegrados. */
export function calcularTotalCobrado(
  cobros: readonly CobroConfirmadoOperativo[],
  decimales = 2,
  monedaCodigo?: string,
): number {
  const monedaObjetivo = monedaCodigo?.trim().toUpperCase();
  const suma = cobros.reduce((total, cobro) => {
    if (cobro.estado_pago !== 'pagado') return total;
    const monedaCobro = cobro.moneda_codigo?.trim().toUpperCase();
    if (monedaObjetivo && monedaCobro && monedaCobro !== monedaObjetivo) return total;
    return total + Math.max(0, Number(cobro.importe) || 0);
  }, 0);
  const precision = Math.max(0, Math.min(4, Number(decimales) || 0));
  const factor = 10 ** precision;
  return Math.round((suma + Number.EPSILON) * factor) / factor;
}

/** Calcula el importe acordado de las reservas aceptadas, sin contar pendientes o rechazadas. */
export function calcularTotalComprometido(
  solicitudes: readonly SolicitudComprometida[],
  precioPorAsientoViaje: number,
  decimales = 2,
): number {
  const suma = solicitudes.reduce((total, solicitud) => {
    if (solicitud.estado !== 'aceptada') return total;
    const cantidad = Math.max(0, Math.floor(Number(solicitud.cantidad_asientos) || 0));
    const precio = Math.max(
      0,
      Number(solicitud.precio_por_asiento ?? precioPorAsientoViaje) || 0,
    );
    return total + cantidad * precio;
  }, 0);
  const precision = Math.max(0, Math.min(4, Number(decimales) || 0));
  const factor = 10 ** precision;
  return Math.round((suma + Number.EPSILON) * factor) / factor;
}

/** No considera iniciado un viaje solo porque haya llegado su horario de salida. */
export function resolverEtapaOperativa(
  estadoViaje: string,
  seguimientoActivo: boolean,
  fechaSalida: string,
  ahora = Date.now(),
): EtapaOperativaViaje {
  if (estadoViaje === 'cancelado') return 'cancelado';
  if (estadoViaje === 'finalizado') return 'finalizado';
  if (seguimientoActivo) return 'en_curso';

  const salida = new Date(fechaSalida).getTime();
  return Number.isFinite(salida) && salida <= ahora
    ? 'listo_para_salir'
    : 'programado';
}

/** Cuenta reservas y plazas confirmadas por separado, y excluye envíos cerrados. */
export function resumirCentroOperaciones(
  solicitudes: readonly SolicitudOperativa[],
  envios: readonly EnvioOperativo[],
) {
  const pendientes = solicitudes.filter(solicitud => solicitud.estado === 'pendiente');
  const confirmadas = solicitudes.filter(solicitud => solicitud.estado === 'aceptada');
  const pasajerosConfirmados = confirmadas.reduce((total, solicitud) => {
    const cantidad = Number(solicitud.cantidad_asientos ?? 1);
    return total + (Number.isFinite(cantidad) ? Math.max(0, Math.floor(cantidad)) : 1);
  }, 0);
  const enviosActivos = envios.filter(envio =>
    envio.estado !== 'entregado' && envio.estado !== 'cancelado',
  );

  return {
    reservasPendientes: pendientes.length,
    reservasConfirmadas: confirmadas.length,
    pasajerosConfirmados,
    enviosActivos: enviosActivos.length,
    enviosPendientes: enviosActivos.filter(envio =>
      envio.estado === 'pendiente' || envio.estado === 'pendiente_pago',
    ).length,
  };
}


export interface DestinatarioAvisoMasivo {
  solicitudId: string;
  pasajeroId: string;
  conversacionId: string;
}

interface SolicitudAvisoMasivo {
  id: string;
  pasajero_id: string;
  estado: string;
}

interface ConversacionAvisoMasivo {
  id: string;
  viaje_id: string;
  pasajero_id: string;
  conductor_id: string;
}

/**
 * Resuelve destinatarios sin crear grupos ni mezclar historiales:
 * cada pasajero recibe el aviso dentro de su propio chat con el conductor.
 */
export function prepararDestinatariosAvisoMasivo(
  solicitudes: readonly SolicitudAvisoMasivo[],
  conversaciones: readonly ConversacionAvisoMasivo[],
  viajeId: string,
  conductorId: string,
  seleccionadas: ReadonlySet<string>,
): {
  destinatarios: DestinatarioAvisoMasivo[];
  sinConversacion: string[];
} {
  const chatsPorPasajero = new Map<string, string>();
  conversaciones.forEach(conversacion => {
    if (
      conversacion.viaje_id === viajeId
      && conversacion.conductor_id === conductorId
      && conversacion.pasajero_id
      && conversacion.id
      && !chatsPorPasajero.has(conversacion.pasajero_id)
    ) {
      chatsPorPasajero.set(conversacion.pasajero_id, conversacion.id);
    }
  });

  const destinatarios: DestinatarioAvisoMasivo[] = [];
  const sinConversacion: string[] = [];
  const pasajerosIncluidos = new Set<string>();

  solicitudes.forEach(solicitud => {
    if (
      !['pendiente', 'aceptada'].includes(solicitud.estado)
      || !solicitud.id
      || !seleccionadas.has(solicitud.id)
    ) return;

    const pasajeroId = solicitud.pasajero_id?.trim();
    if (!pasajeroId) {
      sinConversacion.push(solicitud.id);
      return;
    }
    if (pasajerosIncluidos.has(pasajeroId)) return;
    pasajerosIncluidos.add(pasajeroId);

    const conversacionId = chatsPorPasajero.get(pasajeroId);
    if (!conversacionId) {
      sinConversacion.push(solicitud.id);
      return;
    }
    destinatarios.push({
      solicitudId: solicitud.id,
      pasajeroId,
      conversacionId,
    });
  });

  return { destinatarios, sinConversacion };
}

/** Textos y normalización de presentación compartidos por el centro operativo. */
export function etiquetaEtapa(etapa: EtapaOperativaViaje): string {
  if (etapa === 'programado') return 'Programado';
  if (etapa === 'listo_para_salir') return 'Listo para salir';
  if (etapa === 'en_curso') return 'En curso';
  if (etapa === 'finalizado') return 'Finalizado';
  return 'Cancelado';
}

export function textoEstadoReserva(estado: string): string {
  if (estado === 'aceptada') return 'Confirmada';
  if (estado === 'rechazada') return 'Rechazada';
  if (estado === 'cancelada') return 'Cancelada';
  return 'Pendiente';
}

export function metodoPagoLegible(metodo?: string | null): string {
  if (metodo === 'mercadopago') return 'Mercado Pago';
  if (metodo === 'transferencia') return 'Transferencia';
  if (metodo === 'efectivo') return 'Efectivo';
  return 'A coordinar';
}

export function textoEstadoEnvio(paquete: PackageRequest): string {
  if (paquete.estado === 'pendiente_pago') return 'Seña pendiente';
  if (paquete.estado === 'pendiente') {
    return paquete.estadoPagoSena === 'pendiente_verificacion'
      ? 'Seña en verificación'
      : paquete.estadoPagoSena === 'pagada'
        ? 'Listo para aceptar'
        : 'Esperando seña';
  }
  if (paquete.estado === 'aceptado') return 'En traslado';
  if (paquete.estado === 'entregado') return 'Entregado';
  return 'Cancelado';
}

export function nombresSolicitud(solicitud: SolicitudDto): string[] {
  const nombres = (solicitud.pasajeros ?? [])
    .map(pasajero => pasajero.nombre_completo?.trim()
      || [pasajero.nombre, pasajero.apellido].filter(Boolean).join(' ').trim())
    .filter(Boolean);
  return nombres.length ? nombres : [solicitud.pasajero_nombre?.trim() || 'Pasajero'];
}

export function errorLegible(error: unknown, alternativa: string): string {
  return error instanceof Error && error.message.trim()
    ? error.message
    : alternativa;
}
