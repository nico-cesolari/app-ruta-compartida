// Archivo: mobile/src/presentation/hooks/useUbicacionGpsConductor.ts
/**
 * Gestiona el permiso foreground y el envío de posiciones GPS del conductor.
 * Usa WebSocket como canal principal y HTTP como respaldo.
 */
import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import * as Location from 'expo-location';
import type { SeguimientoViajeDto, ViajesApi } from '../../data/datasources/ViajesApi';
import { normalizarPosicionSeguimiento } from '../utils/NormalizarPosicionSeguimiento';
import type { PreguntarAplicacion } from './useDialogosAplicacion';

interface Props {
  modo: 'conductor' | 'pasajero';
  activo: boolean;
  estadoViaje?: string;
  viajeId: string;
  preguntar: PreguntarAplicacion;
  setSeguimiento: Dispatch<SetStateAction<SeguimientoViajeDto | null>>;
  setError: Dispatch<SetStateAction<string | null>>;
  viajesApi: Pick<ViajesApi, 'enviarUbicacionViaje'>;
  socketRef: MutableRefObject<WebSocket | null>;
  socketAutenticadoRef: MutableRefObject<boolean>;
}

/** Solicita permiso solo cuando hace falta y deja de observar al salir del contexto. */
export function useUbicacionGpsConductor({
  modo,
  activo,
  estadoViaje,
  viajeId,
  preguntar,
  setSeguimiento,
  setError,
  viajesApi,
  socketRef,
  socketAutenticadoRef,
}: Props) {
  const envioGPS = useRef(false);
  const watcher = useRef<Location.LocationSubscription | null>(null);

  const solicitarPermisoGPS = useCallback(async (): Promise<boolean> => {
    try {
      const actual = await Location.getForegroundPermissionsAsync();
      if (actual.granted) return true;
      const continuar = await preguntar(
        'Compartir tu ubicación',
        'Mientras el viaje esté en curso, Ruta Compartida enviará tu posición cada pocos segundos para que los pasajeros con reserva aceptada puedan seguir el recorrido. Podés detenerlo al finalizar el viaje.',
        'Continuar',
        'Ahora no',
        'confirmacion',
      );
      if (!continuar) return false;
      return (await Location.requestForegroundPermissionsAsync()).status === 'granted';
    } catch {
      return false;
    }
  }, [preguntar]);

  useEffect(() => {
    let desmontado = false;
    const iniciarWatcher = async () => {
      if (modo !== 'conductor' || !activo || estadoViaje === 'finalizado') return;
      const permitido = await solicitarPermisoGPS();
      if (desmontado) return;
      if (!permitido) {
        setError('No se puede compartir el recorrido sin permiso de ubicación.');
        return;
      }

      try {
        const nuevaSuscripcion = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, distanceInterval: 10, timeInterval: 5000 },
          posicion => {
            const posicionNormalizada = normalizarPosicionSeguimiento(posicion.coords);
            if (!posicionNormalizada) return;
            const { latitud, longitud, rumbo, velocidad, precision, timestamp } = posicionNormalizada;

            setSeguimiento(actual => ({
              ...(actual ?? { viaje_id: viajeId, activo: true, estado_viaje: 'publicado' }),
              latitud,
              longitud,
              rumbo,
              velocidad,
              precision_m: precision,
              actualizado: timestamp,
            }));
            if (precision !== null && precision > 200) return;

            const socket = socketRef.current;
            if (socket?.readyState === WebSocket.OPEN && socketAutenticadoRef.current) {
              try {
                socket.send(JSON.stringify({
                  type: 'position',
                  lat: latitud,
                  lng: longitud,
                  heading: rumbo,
                  speed: velocidad,
                  precision_m: precision,
                  timestamp,
                }));
                return;
              } catch {
                socketAutenticadoRef.current = false;
              }
            }

            if (envioGPS.current) return;
            envioGPS.current = true;
            void viajesApi.enviarUbicacionViaje(viajeId, {
              latitud,
              longitud,
              rumbo,
              velocidad,
              precision_m: precision,
            }).then(respuesta => {
              setSeguimiento(actual => actual ? {
                ...actual,
                actualizado: respuesta.actualizado ?? actual.actualizado,
                eta_segundos: respuesta.eta_segundos ?? actual.eta_segundos,
                distancia_restante_m: respuesta.distancia_restante_m ?? actual.distancia_restante_m,
                polyline: respuesta.polyline ?? actual.polyline,
                fuente_eta: respuesta.fuente_eta ?? actual.fuente_eta,
              } : actual);
            }).catch(error => {
              setError(error instanceof Error ? error.message : 'No se pudo compartir la ubicación GPS.');
            }).finally(() => {
              envioGPS.current = false;
            });
          },
        );

        if (desmontado) nuevaSuscripcion.remove();
        else watcher.current = nuevaSuscripcion;
      } catch (errorGPS) {
        if (!desmontado) {
          setError(errorGPS instanceof Error ? errorGPS.message : 'No se pudo iniciar el seguimiento GPS.');
        }
      }
    };

    void iniciarWatcher();
    return () => {
      desmontado = true;
      if (watcher.current !== null) {
        watcher.current.remove();
        watcher.current = null;
      }
    };
  }, [
    modo,
    activo,
    estadoViaje,
    viajeId,
    solicitarPermisoGPS,
    setError,
    setSeguimiento,
    viajesApi,
    socketRef,
    socketAutenticadoRef,
  ]);

  return { solicitarPermisoGPS };
}
