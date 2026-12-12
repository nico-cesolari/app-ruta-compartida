// Archivo: mobile/src/modules/actividades/application/PrepararCronologiaActividades.ts
import type { ActividadCronologica, PaqueteActividad, SolicitudActividad } from './TiposActividad';

/** Valida el mínimo de una solicitud antes de incluirla en la cronología. */
function solicitudValida<T extends SolicitudActividad>(
  solicitud: T | null | undefined,
): solicitud is T {
  return Boolean(
    solicitud
    && typeof solicitud === 'object'
    && typeof solicitud.id === 'string'
    && typeof solicitud.viaje_id === 'string'
    && typeof solicitud.estado === 'string',
  );
}

/** Valida el mínimo de un envío antes de incluirlo en la cronología. */
function paqueteValido<T extends PaqueteActividad>(
  paquete: T | null | undefined,
): paquete is T {
  return Boolean(
    paquete
    && typeof paquete === 'object'
    && typeof paquete.id === 'string'
    && typeof paquete.estado === 'string'
    && typeof paquete.creado === 'number',
  );
}

/** Une reservas y envíos válidos en una cronología ordenada y excluye datos demo en producción. */
export function prepararCronologiaActividades<
  TSolicitud extends SolicitudActividad,
  TPaquete extends PaqueteActividad,
>(
  solicitudes: readonly (TSolicitud | null | undefined)[],
  paquetes: readonly (TPaquete | null | undefined)[],
  mostrarDatosDemo: boolean,
): ActividadCronologica<TSolicitud, TPaquete>[] {
  const solicitudesValidas = solicitudes.filter(solicitudValida);
  const paquetesValidos = paquetes.filter(paqueteValido);

  return [
    ...solicitudesValidas.map(solicitud => ({
      tipo: 'reserva' as const,
      fecha: new Date(solicitud.creado).getTime() || 0,
      solicitud,
    })),
    ...paquetesValidos.map(paquete => ({
      tipo: 'envio' as const,
      fecha: paquete.creado * 1000,
      paquete,
    })),
  ].filter(actividad => {
    if (mostrarDatosDemo) return true;
    return actividad.tipo === 'reserva'
      ? !Boolean(actividad.solicitud.es_demo)
      : !Boolean(actividad.paquete.esDemo);
  }).sort((a, b) => b.fecha - a.fecha);
}
