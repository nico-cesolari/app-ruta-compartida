// Archivo: mobile/src/modules/soporte/application/MapearViajeReportable.ts
import type {
  SolicitudSoporteFuente,
  ViajeReportable,
  ViajeSoporteFuente,
} from '../domain/AyudaSoporte';

export function filaDesdeViaje(viaje: ViajeSoporteFuente): ViajeReportable {
  return {
    id: viaje.id,
    titulo: `${viaje.origen} → ${viaje.destino}`,
    fecha: viaje.fecha_salida_local || viaje.fecha_salida || '',
    estado: viaje.estado || 'sin estado',
    rol: 'Conductor',
  };
}

export function filaDesdeSolicitud(solicitud: SolicitudSoporteFuente): ViajeReportable {
  return {
    id: solicitud.viaje_id,
    titulo: `${solicitud.origen || 'Origen'} → ${solicitud.destino || 'Destino'}`,
    fecha: solicitud.fecha_salida || solicitud.creado,
    estado: solicitud.estado,
    rol: 'Pasajero',
  };
}
