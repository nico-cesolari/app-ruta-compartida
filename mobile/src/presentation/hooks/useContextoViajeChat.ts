// Archivo: mobile/src/presentation/hooks/useContextoViajeChat.ts
import { useEffect, useState } from 'react';
import type { PuntoEncuentroChat } from './TiposUbicacionesVivasChat';
import type { ServiciosChat } from './useServiciosChat';
import type { TipoConversacionChat } from '../../modules/mensajeria';
import type { ViajeDto } from '../../data/datasources/ViajesApi';

type ServiciosContextoViaje = Pick<
  ServiciosChat,
  'obtenerViaje' | 'obtenerMisSolicitudes' | 'obtenerSolicitudes'
>;

interface Props {
  activaPantalla: boolean;
  conversacionId: string | null;
  tipoConversacion: TipoConversacionChat;
  viajeId?: string;
  pasajeroId?: string;
  servicios: ServiciosContextoViaje;
}

interface DatoPorConversacion<T> {
  conversacionId: string;
  valor: T;
}

function extraerCoordenadas(valor: string): PuntoEncuentroChat | null {
  const coincidencia = valor.match(/(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)/);
  if (!coincidencia) return null;

  const lat = Number(coincidencia[1]);
  const lng = Number(coincidencia[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)
    || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;

  return { lat, lng, label: valor };
}

/** Recupera el viaje y resuelve el punto de encuentro aceptado para el mapa del chat. */
export function useContextoViajeChat({
  activaPantalla,
  conversacionId,
  tipoConversacion,
  viajeId,
  pasajeroId,
  servicios,
}: Props) {
  const [viajeGuardado, setViajeGuardado] = useState<DatoPorConversacion<ViajeDto | null> | null>(null);
  const [puntoGuardado, setPuntoGuardado] = useState<DatoPorConversacion<PuntoEncuentroChat> | null>(null);

  useEffect(() => {
    if (!activaPantalla || !conversacionId || tipoConversacion !== 'viaje' || !viajeId) return;
    let vigente = true;

    void servicios.obtenerViaje(viajeId)
      .then(viaje => {
        if (vigente) setViajeGuardado({ conversacionId, valor: viaje });
      })
      .catch(() => {
        if (vigente) setViajeGuardado({ conversacionId, valor: null });
      });

    return () => { vigente = false; };
  }, [activaPantalla, conversacionId, tipoConversacion, viajeId, servicios]);

  useEffect(() => {
    if (
      !activaPantalla
      || !conversacionId
      || tipoConversacion !== 'viaje'
      || !viajeId
      || !pasajeroId
    ) return;

    let vigente = true;
    const idConversacion = conversacionId;

    void Promise.allSettled([
      servicios.obtenerMisSolicitudes(),
      servicios.obtenerSolicitudes(viajeId),
    ]).then(async resultados => {
      if (!vigente) return;

      const solicitudes = resultados.flatMap(resultado =>
        resultado.status === 'fulfilled' ? resultado.value : [],
      );
      const aceptada = solicitudes.find(solicitud =>
        solicitud.viaje_id === viajeId
        && solicitud.pasajero_id === pasajeroId
        && solicitud.estado === 'aceptada'
        && Boolean(solicitud.punto_encuentro?.trim()),
      );
      const direccion = aceptada?.punto_encuentro?.trim();
      if (!direccion) return;

      const coordenadas = extraerCoordenadas(direccion);
      if (coordenadas) {
        if (vigente) setPuntoGuardado({ conversacionId: idConversacion, valor: coordenadas });
        return;
      }

      try {
        const respuesta = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ar&q=${encodeURIComponent(direccion)}`,
          { headers: { 'Accept-Language': 'es-AR', 'User-Agent': 'RutaCompartida/1.0' } },
        );
        if (!respuesta.ok) return;

        const resultadosGeo = await respuesta.json() as {
          lat: string;
          lon: string;
          display_name?: string;
        }[];
        const primero = resultadosGeo[0];
        if (!vigente || !primero) return;

        const lat = Number(primero.lat);
        const lng = Number(primero.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)
          || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;

        setPuntoGuardado({
          conversacionId: idConversacion,
          valor: {
            lat,
            lng,
            label: direccion || primero.display_name || 'Punto de encuentro',
          },
        });
      } catch {
        // El mapa sigue mostrando la ubicación sin inventar una distancia estimada.
      }
    });

    return () => { vigente = false; };
  }, [activaPantalla, conversacionId, tipoConversacion, viajeId, pasajeroId, servicios]);

  return {
    viaje: conversacionId && viajeGuardado?.conversacionId === conversacionId
      ? viajeGuardado.valor
      : null,
    puntoEncuentro: conversacionId && puntoGuardado?.conversacionId === conversacionId
      ? puntoGuardado.valor
      : null,
  };
}
