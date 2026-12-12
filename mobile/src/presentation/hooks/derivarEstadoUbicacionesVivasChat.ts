// Archivo: mobile/src/presentation/hooks/derivarEstadoUbicacionesVivasChat.ts
import type { ViajeDto } from '../../data/datasources/ViajesApi';
import type { MensajeChatDto } from './useColaMensajesOffline';
import type { PuntoEncuentroChat, VisorMapaChat } from './TiposUbicacionesVivasChat';

interface OpcionesPuntoEncuentro {
  visorMapa: VisorMapaChat | null;
  puntoEncuentroLive: PuntoEncuentroChat | null;
  viaje: ViajeDto | null;
}

export function resolverPuntoEncuentroParaMapa({
  visorMapa,
  puntoEncuentroLive,
  viaje,
}: OpcionesPuntoEncuentro): PuntoEncuentroChat | undefined {
  if (visorMapa?.puntoEncuentro) return visorMapa.puntoEncuentro;
  if (puntoEncuentroLive) return puntoEncuentroLive;
  if (viaje?.origen_latitud == null || viaje.origen_longitud == null) return undefined;
  return {
    lat: Number(viaje.origen_latitud),
    lng: Number(viaje.origen_longitud),
    label: viaje.origen,
  };
}

export function permiteCompartirUbicacionPorVentana(
  tipoViaje: 'viaje' | 'amigo',
  viaje: ViajeDto | null,
  ahora: number,
): boolean {
  if (tipoViaje !== 'viaje' || !viaje?.fecha_salida) return false;
  const salida = Date.parse(viaje.fecha_salida);
  return Number.isFinite(salida)
    && ahora >= salida - 2 * 60 * 60 * 1000
    && ahora < salida + 8 * 60 * 60 * 1000;
}

export function buscarUbicacionPropiaActiva(
  mensajes: MensajeChatDto[],
  usuarioId: string | undefined,
  ahora: number,
): MensajeChatDto | undefined {
  return mensajes.find(mensaje => {
    const ubicacion = mensaje.liveLocation;
    return mensaje.tipo === 'live_location'
      && ubicacion?.status === 'active'
      && mensaje.autor_id === usuarioId
      && Date.parse(ubicacion.expiresAt) > ahora;
  });
}
