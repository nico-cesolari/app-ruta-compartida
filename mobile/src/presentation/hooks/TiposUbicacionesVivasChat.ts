// Archivo: mobile/src/presentation/hooks/TiposUbicacionesVivasChat.ts

export interface PuntoEncuentroChat {
  lat: number;
  lng: number;
  label: string;
}

export interface VisorMapaChat {
  lat: number;
  lng: number;
  address: string;
  live?: boolean;
  sessionId?: string;
  nombre?: string;
  puntoEncuentro?: PuntoEncuentroChat;
}
