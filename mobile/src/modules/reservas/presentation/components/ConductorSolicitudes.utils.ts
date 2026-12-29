// Archivo: mobile/src/modules/reservas/presentation/components/ConductorSolicitudes.utils.ts
/** Lógica pura compartida para presentar solicitudes recibidas por el conductor. */
import type {
  EncuentroPasajeroBodyDto,
  PasajeroReservaDto,
  SolicitudDto,
} from '../..';
import type { ViajeDto } from '../../../viajes';

export function obtenerHora(fecha?: string | null): string {
  if (!fecha) return '';
  return fecha.match(/[T ](\d{2}:\d{2})/)?.[1] ?? '';
}

export function obtenerPasajeros(solicitud: SolicitudDto): PasajeroReservaDto[] {
  if (solicitud.pasajeros?.length) return solicitud.pasajeros;

  return [{
    usuario_id: solicitud.pasajero_id,
    nombre: solicitud.pasajero_nombre || 'Pasajero',
    apellido: '',
    nombre_completo: solicitud.pasajero_nombre || 'Pasajero',
  }];
}

export function nombrePasajero(pasajero: PasajeroReservaDto): string {
  return pasajero.nombre_completo?.trim()
    || `${pasajero.nombre ?? ''} ${pasajero.apellido ?? ''}`.trim()
    || 'Pasajero';
}

export function construirEncuentrosIniciales(
  solicitud: SolicitudDto,
  viaje: ViajeDto | undefined,
): EncuentroPasajeroBodyDto[] {
  const pasajeros = obtenerPasajeros(solicitud);

  return pasajeros.map((_, indice) => {
    const guardado = solicitud.encuentros?.find(
      encuentro => encuentro.pasajero_indice === indice,
    );

    return {
      pasajero_indice: indice,
      punto_encuentro: guardado?.punto_encuentro
        || solicitud.punto_encuentro
        || viaje?.origen
        || '',
      hora_encuentro: guardado?.hora_encuentro
        || obtenerHora(solicitud.fecha_salida || viaje?.fecha_salida),
      ...(guardado?.latitud != null ? { latitud: guardado.latitud } : {}),
      ...(guardado?.longitud != null ? { longitud: guardado.longitud } : {}),
    };
  });
}

export function fechaVisible(fecha?: string): string {
  if (!fecha) return 'Fecha no disponible';

  const valor = new Date(fecha);
  if (Number.isNaN(valor.getTime())) return 'Fecha no disponible';

  return valor.toLocaleDateString('es-AR', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  });
}

export function normalizarBusqueda(valor: string): string {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR').trim();
}

export function claveDiaViaje(valor?: string | null): string {
  if (!valor) return 'sin-fecha';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'sin-fecha';
  return `${fecha.getFullYear()}-${fecha.getMonth()}-${fecha.getDate()}`;
}

export function etiquetaDiaViaje(valor?: string | null): string {
  if (!valor) return 'Fecha no disponible';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Fecha no disponible';
  return fecha.toLocaleDateString('es-AR', {
    weekday: 'short', day: 'numeric', month: 'short',
  }).replace(',', '').replace(/\./g, '').replace(/^./, letra => letra.toLocaleUpperCase('es-AR'));
}

/** Solo muestra solicitudes pendientes mientras quede al menos un asiento libre. */
export function viajeTieneLugaresDisponiblesParaSolicitudes(
  viaje: ViajeDto | null | undefined,
): boolean {
  if (!viaje) return false;
  const disponibles = Number(viaje.asientos_disponibles);
  const estado = String(viaje.estado ?? '').trim().toLocaleLowerCase('es-AR');
  return Number.isFinite(disponibles) && disponibles > 0 && estado !== 'completo';
}

