// Archivo: mobile/src/presentation/hooks/useCompartirAlertaWhatsapp.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  construirMensajeWhatsappAlerta,
  crearUrlInvitacionConductoresWhatsapp,
  type DatosAlertaWhatsapp,
} from '../../core/utils/MensajeCompartirViajeWhatsapp';
import { abrirCompositorWhatsapp } from '../utils/AbrirCompositorWhatsapp';

type MostrarError = (titulo: string, mensaje: string) => void;

interface Opciones {
  dominio: string;
  mostrarError: MostrarError;
}

/** Comparte una alerta de pasajero con una invitación explícita a publicar viajes. */
export function useCompartirAlertaWhatsapp({ dominio, mostrarError }: Opciones) {
  const [compartiendoWhatsapp, setCompartiendoWhatsapp] = useState(false);
  const enCursoRef = useRef(false);
  const montadaRef = useRef(true);

  useEffect(() => {
    montadaRef.current = true;
    return () => { montadaRef.current = false; };
  }, []);

  const compartirAlertaWhatsapp = useCallback(async (alerta: DatosAlertaWhatsapp) => {
    if (enCursoRef.current) return;

    const dominioEfectivo = dominio.trim() || (__DEV__ ? 'example.com' : '');
    const url = crearUrlInvitacionConductoresWhatsapp(dominioEfectivo);
    if (!url) {
      mostrarError(
        'No se puede compartir la búsqueda',
        'Configurá un dominio HTTPS público para invitar a conductores desde WhatsApp.',
      );
      return;
    }

    enCursoRef.current = true;
    if (montadaRef.current) setCompartiendoWhatsapp(true);
    try {
      const mensaje = construirMensajeWhatsappAlerta(alerta, url);
      await abrirCompositorWhatsapp(mensaje, 'Busco viaje · Ruta Compartida');
    } catch (cause) {
      if (montadaRef.current) mostrarError(
        'No se pudo compartir la búsqueda',
        cause instanceof Error && cause.message.trim()
          ? cause.message : 'No se pudo abrir WhatsApp ni el menú alternativo para compartir.',
      );
    } finally {
      enCursoRef.current = false;
      if (montadaRef.current) setCompartiendoWhatsapp(false);
    }
  }, [dominio, mostrarError]);

  return { compartiendoWhatsapp, compartirAlertaWhatsapp };
}
