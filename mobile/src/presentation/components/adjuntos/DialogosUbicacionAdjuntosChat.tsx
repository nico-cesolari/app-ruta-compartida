// Archivo: mobile/src/presentation/components/adjuntos/DialogosUbicacionAdjuntosChat.tsx

import type { DuracionUbicacionChat } from '../../hooks/useUbicacionAdjuntosChat';
import { DialogoUbicacionFijaChat } from './DialogoUbicacionFijaChat';
import { DialogoUbicacionTiempoRealChat } from './DialogoUbicacionTiempoRealChat';

interface Punto {
  lat: number;
  lng: number;
}

interface Props {
  previewUbicacion: boolean;
  previewTiempoReal: boolean;
  punto: Punto | null;
  direccion: string;
  duracion: DuracionUbicacionChat;
  cargando: boolean;
  nombreDestinatario: string;
  onCambiarPreviewUbicacion: (visible: boolean) => void;
  onCambiarPreviewTiempoReal: (visible: boolean) => void;
  onMoverPunto: (punto: Punto) => void;
  onCambiarDuracion: (duracion: DuracionUbicacionChat) => void;
  onConfirmarUbicacion: () => void;
  onConfirmarTiempoReal: () => void;
}

/** Coordina los dos diálogos sin mezclar sus reglas de presentación. */
export function DialogosUbicacionAdjuntosChat(props: Props) {
  return (
    <>
      <DialogoUbicacionFijaChat
        visible={props.previewUbicacion}
        punto={props.punto}
        direccion={props.direccion}
        cargando={props.cargando}
        onCerrar={() => props.onCambiarPreviewUbicacion(false)}
        onMoverPunto={props.onMoverPunto}
        onConfirmar={props.onConfirmarUbicacion}
      />
      <DialogoUbicacionTiempoRealChat
        visible={props.previewTiempoReal}
        punto={props.punto}
        duracion={props.duracion}
        cargando={props.cargando}
        nombreDestinatario={props.nombreDestinatario}
        onCerrar={() => props.onCambiarPreviewTiempoReal(false)}
        onCambiarDuracion={props.onCambiarDuracion}
        onConfirmar={props.onConfirmarTiempoReal}
      />
    </>
  );
}
