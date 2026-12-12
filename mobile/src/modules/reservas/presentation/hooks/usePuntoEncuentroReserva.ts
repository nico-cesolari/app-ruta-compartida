// Archivo: mobile/src/modules/reservas/presentation/hooks/usePuntoEncuentroReserva.ts
import { useCallback, useState, type MutableRefObject } from 'react';
import * as Location from 'expo-location';
import type { SolicitudDto } from '../../data/dto/ReservasDtos';
import type { CoordenadasPuntoEncuentro } from '../../domain/SolicitudReserva';

async function geocodificarPuntoEncuentro(
  punto: string,
  viajeResumen?: string,
): Promise<CoordenadasPuntoEncuentro | null> {
  const localidadOrigen = (viajeResumen ?? '').split('→')[0]?.trim() ?? '';
  const consulta = [punto, localidadOrigen, 'Argentina'].filter(Boolean).join(', ');
  try {
    const resultados = await Location.geocodeAsync(consulta);
    const ubicacion = resultados.find(resultado => (
      Number.isFinite(resultado.latitude)
      && Number.isFinite(resultado.longitude)
      && resultado.latitude >= -90 && resultado.latitude <= 90
      && resultado.longitude >= -180 && resultado.longitude <= 180
    ));
    return ubicacion
      ? { latitud: ubicacion.latitude, longitud: ubicacion.longitude }
      : null;
  } catch {
    return null;
  }
}

type SolicitudConViajeResumen = SolicitudDto & { viajeResumen: string };

interface OpcionesPuntoEncuentro {
  solicitudesEnProcesoRef: MutableRefObject<Set<string>>;
  estaMontada: () => boolean;
  guardarEnServidor: (
    solicitudId: string,
    punto: string,
    coordenadas?: CoordenadasPuntoEncuentro,
  ) => Promise<{
    punto_encuentro: string;
    punto_encuentro_actualizado?: string | null;
    punto_encuentro_latitud?: number | null;
    punto_encuentro_longitud?: number | null;
    aviso_cercania_disponible?: boolean;
  }>;
  geocodificarPunto?: (
    punto: string,
    viajeResumen?: string,
  ) => Promise<CoordenadasPuntoEncuentro | null>;
  actualizarSolicitudes: (actualizar: (actuales: SolicitudConViajeResumen[]) => SolicitudConViajeResumen[]) => void;
  mostrarFeedback: (titulo: string, mensaje: string) => void;
  mostrarToast: (mensaje: string) => void;
}

/** Gestiona la edición y persistencia del punto de encuentro de una reserva aceptada. */
export function usePuntoEncuentroReserva({
  solicitudesEnProcesoRef,
  estaMontada,
  guardarEnServidor,
  geocodificarPunto = geocodificarPuntoEncuentro,
  actualizarSolicitudes,
  mostrarFeedback,
  mostrarToast,
}: OpcionesPuntoEncuentro) {
  const [puntosEdicion, setPuntosEdicion] = useState<Record<string, string>>({});
  const [puntoGuardando, setPuntoGuardando] = useState<string | null>(null);

  const guardarPuntoEncuentro = useCallback(async (solicitud: SolicitudDto) => {
    if (!solicitud || typeof solicitud !== 'object' || solicitud.estado !== 'aceptada'
      || solicitudesEnProcesoRef.current.has(solicitud.id)) return;
    const punto = (puntosEdicion[solicitud.id] ?? solicitud.punto_encuentro ?? '')
      .trim()
      .replace(/\s+/g, ' ');
    if (punto.length > 240) {
      mostrarFeedback('Punto demasiado largo', 'El punto de encuentro puede tener hasta 240 caracteres.');
      return;
    }
    if (punto.length < 2) {
      mostrarFeedback('Falta el punto de encuentro', 'Indicá una referencia concreta, como una terminal o una esquina.');
      return;
    }

    const puntoSinCambios = punto === (solicitud.punto_encuentro ?? '').trim().replace(/\s+/g, ' ');
    const necesitaGeolocalizar = solicitud.aviso_cercania_disponible === false;
    if (puntoSinCambios && !necesitaGeolocalizar) {
      setPuntosEdicion(actuales => ({ ...actuales, [solicitud.id]: punto }));
      return;
    }

    solicitudesEnProcesoRef.current.add(solicitud.id);
    setPuntoGuardando(solicitud.id);
    try {
      const contexto = (solicitud as SolicitudDto & { viajeResumen?: string }).viajeResumen;
      const coordenadas = await geocodificarPunto(punto, contexto);
      const guardado = coordenadas
        ? await guardarEnServidor(solicitud.id, punto, coordenadas)
        : await guardarEnServidor(solicitud.id, punto);
      if (!estaMontada()) return;
      const latitud = guardado.punto_encuentro_latitud ?? coordenadas?.latitud ?? null;
      const longitud = guardado.punto_encuentro_longitud ?? coordenadas?.longitud ?? null;
      const avisosDisponibles = guardado.aviso_cercania_disponible
        ?? (latitud !== null && longitud !== null);
      actualizarSolicitudes(actuales => actuales.map(item => item.id === solicitud.id
        ? {
          ...item,
          punto_encuentro: guardado.punto_encuentro,
          punto_encuentro_actualizado: guardado.punto_encuentro_actualizado,
          punto_encuentro_latitud: latitud,
          punto_encuentro_longitud: longitud,
          aviso_cercania_disponible: avisosDisponibles,
        }
        : item));
      setPuntosEdicion(actuales => ({ ...actuales, [solicitud.id]: guardado.punto_encuentro }));
      if (avisosDisponibles) {
        mostrarToast('Punto de encuentro guardado.');
      } else {
        mostrarFeedback(
          'Avisos automáticos no disponibles',
          'Guardamos el punto, pero no pudimos ubicarlo en el mapa. Probá con una dirección más precisa para activar los avisos de cercanía y llegada.',
        );
      }
    } catch (error) {
      if (estaMontada()) mostrarFeedback('No se pudo guardar el punto', error instanceof Error ? error.message : 'Intentá nuevamente.');
    } finally {
      solicitudesEnProcesoRef.current.delete(solicitud.id);
      if (estaMontada()) setPuntoGuardando(null);
    }
  }, [
    actualizarSolicitudes, estaMontada, guardarEnServidor, geocodificarPunto,
    mostrarFeedback, mostrarToast, puntosEdicion, solicitudesEnProcesoRef,
  ]);

  return { puntosEdicion, setPuntosEdicion, puntoGuardando, guardarPuntoEncuentro };
}
