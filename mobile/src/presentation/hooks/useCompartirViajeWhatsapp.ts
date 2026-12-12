// Archivo: mobile/src/presentation/hooks/useCompartirViajeWhatsapp.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  crearUrlCortaViajeCompartido,
  crearUrlWebViajesCompartidos,
} from '../../core/utils/enlacesViajesCompartidos';
import {
  construirMensajeWhatsappViaje,
  type DatosViajeWhatsapp,
} from '../../core/utils/MensajeCompartirViajeWhatsapp';
import { abrirCompositorWhatsapp } from '../utils/AbrirCompositorWhatsapp';

type CrearEnlace = (viajeId: string) => Promise<{ codigo: string }>;
type MostrarError = (titulo: string, mensaje: string) => void;

interface Opciones {
  dominio: string;
  crearEnlace: CrearEnlace;
  mostrarError: MostrarError;
}

/** Comparte un viaje con enlace corto persistente y texto preparado para WhatsApp. */
export function useCompartirViajeWhatsapp({ dominio, crearEnlace, mostrarError }: Opciones) {
  const [compartiendoViajeId, setCompartiendoViajeId] = useState<string | null>(null);
  const enCursoRef = useRef(false);
  const montadaRef = useRef(true);

  useEffect(() => {
    montadaRef.current = true;
    return () => { montadaRef.current = false; };
  }, []);

  const compartirViaje = useCallback(async (viaje: DatosViajeWhatsapp) => {
    if (enCursoRef.current) return;

    // En desarrollo se permite generar mensajes con el dominio de prueba solicitado,
    // incluso cuando Expo todavía no recibió EXPO_PUBLIC_APP_LINK_DOMAIN.
    const dominioEfectivo = dominio.trim() || (__DEV__ ? 'example.com' : '');
    const urlRespaldo = crearUrlWebViajesCompartidos(dominioEfectivo, [viaje.id]);
    if (!urlRespaldo) {
      mostrarError(
        'No se puede compartir el viaje',
        'Configurá un dominio HTTPS público para compartir viajes desde esta versión.',
      );
      return;
    }

    enCursoRef.current = true;
    if (montadaRef.current) setCompartiendoViajeId(viaje.id);
    try {
      // El enlace corto mejora la presentación, pero no debe bloquear el mensaje.
      // La URL pública larga ya está soportada por la web y sirve como respaldo.
      let url = urlRespaldo;
      try {
        const respuesta = await crearEnlace(viaje.id);
        url = crearUrlCortaViajeCompartido(dominioEfectivo, respuesta.codigo) ?? urlRespaldo;
      } catch {
        // API no disponible, migración pendiente o viaje no resoluble:
        // compartir igualmente con la ruta pública compatible.
      }

      const mensaje = construirMensajeWhatsappViaje(viaje, url);
      await abrirCompositorWhatsapp(mensaje, 'Viaje en Ruta Compartida');
    } catch (cause) {
      if (montadaRef.current) mostrarError(
        'No se pudo compartir el viaje',
        cause instanceof Error && cause.message.trim()
          ? cause.message : 'No se pudo abrir WhatsApp ni el menú alternativo para compartir.',
      );
    } finally {
      enCursoRef.current = false;
      if (montadaRef.current) setCompartiendoViajeId(null);
    }
  }, [crearEnlace, dominio, mostrarError]);

  return { compartiendoViajeId, compartirViaje };
}
