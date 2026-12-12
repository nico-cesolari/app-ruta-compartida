// Archivo: mobile/src/presentation/hooks/useReporteAdjuntoChat.ts
import { useCallback } from 'react';
import type { TipoConversacionChat } from '../../modules/mensajeria';
import type { MensajeChatDto } from './useColaMensajesOffline';

interface AccionReporteAdjunto {
  text: string;
  style?: 'cancel' | 'destructive';
  onPress?: () => void;
}

interface OpcionesReporteAdjuntoChat {
  conversacionId: string | null;
  tipoConversacion: TipoConversacionChat;
  reportarAdjunto: (
    conversacionId: string,
    mensajeId: string,
    tipo: TipoConversacionChat,
    motivo: string,
  ) => Promise<unknown>;
  alertar: (titulo: string, mensaje: string, acciones?: AccionReporteAdjunto[]) => void;
}

/** Flujo de confirmación y reporte de adjuntos inapropiados. */
export function useReporteAdjuntoChat({
  conversacionId,
  tipoConversacion,
  reportarAdjunto,
  alertar,
}: OpcionesReporteAdjuntoChat) {
  const solicitarReporteAdjunto = useCallback((mensaje: MensajeChatDto) => {
    if (!conversacionId || (mensaje.tipo !== 'image' && mensaje.tipo !== 'file')) return;
    alertar(
      'Reportar adjunto',
      'Vamos a registrar el reporte para que pueda revisarse. ¿Querés continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Reportar',
          style: 'destructive',
          onPress: () => {
            void reportarAdjunto(conversacionId, mensaje.id, tipoConversacion, 'Contenido inapropiado')
              .then(() => alertar('Reporte enviado', 'Gracias. Registramos el reporte del adjunto.'))
              .catch(error => alertar(
                'No se pudo reportar',
                error instanceof Error ? error.message : 'Intentá de nuevo.',
              ));
          },
        },
      ],
    );
  }, [alertar, conversacionId, reportarAdjunto, tipoConversacion]);

  return { solicitarReporteAdjunto };
}
