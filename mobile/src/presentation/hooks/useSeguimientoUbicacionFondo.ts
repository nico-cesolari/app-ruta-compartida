// Archivo: mobile/src/presentation/hooks/useSeguimientoUbicacionFondo.ts
/**
 * Piloto: no inicia servicios nativos de ubicación en segundo plano.
 * El seguimiento del viaje continúa con GPS en primer plano mientras la pantalla
 * de seguimiento permanece abierta. Esta separación evita permisos permanentes.
 */
import type { Dispatch, SetStateAction } from 'react';
import type { PreguntarAplicacion } from './useDialogosAplicacion';

interface Props {
  modo: 'conductor' | 'pasajero';
  activo: boolean;
  viajeId: string;
  estadoViaje?: string;
  preguntar: PreguntarAplicacion;
  setError: Dispatch<SetStateAction<string | null>>;
}

/** Mantiene la interfaz esperada por la pantalla, sin activar GPS en segundo plano. */
export function useSeguimientoUbicacionFondo(_props: Props) {
  return { permisoFondo: null };
}
