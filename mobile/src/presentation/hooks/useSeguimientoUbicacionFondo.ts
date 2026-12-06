/**
 * Gestiona el permiso y el ciclo de vida del seguimiento GPS en segundo plano.
 * La pantalla consume únicamente el estado necesario para explicar el permiso.
 */
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { AppState } from 'react-native';
import {
  activarSeguimientoUbicacionFondo,
  detenerSeguimientoUbicacionFondo,
  pausarSeguimientoUbicacionFondo,
  prepararSeguimientoUbicacionFondo,
  type PermisoSeguimientoFondo,
} from '../../core/location/SeguimientoViajeTask';
import type { PreguntarAplicacion } from './useDialogosAplicacion';

interface Props {
  modo: 'conductor' | 'pasajero';
  activo: boolean;
  viajeId: string;
  estadoViaje?: string;
  preguntar: PreguntarAplicacion;
  setError: Dispatch<SetStateAction<string | null>>;
}

/** Mantiene el servicio nativo solo mientras el viaje y los permisos lo permiten. */
export function useSeguimientoUbicacionFondo({
  modo,
  activo,
  viajeId,
  estadoViaje,
  preguntar,
  setError,
}: Props) {
  const [permisoFondo, setPermisoFondo] = useState<PermisoSeguimientoFondo | null>(null);
  const permisoFondoRef = useRef<PermisoSeguimientoFondo | null>(null);
  const conservarFondoAlSalir = useRef(false);

  useEffect(() => {
    conservarFondoAlSalir.current = modo === 'conductor' && activo && estadoViaje !== 'finalizado';
  }, [modo, activo, estadoViaje]);

  useEffect(() => {
    let vigente = true;
    let suscripcionAppState: { remove: () => void } | null = null;

    if (modo !== 'conductor' || !activo || estadoViaje === 'finalizado') {
      permisoFondoRef.current = null;
      const frameReset = requestAnimationFrame(() => setPermisoFondo(null));
      void detenerSeguimientoUbicacionFondo(viajeId);
      return () => {
        vigente = false;
        cancelAnimationFrame(frameReset);
      };
    }

    const prepararFondo = async () => {
      const resultado = await prepararSeguimientoUbicacionFondo(viajeId, () => preguntar(
        'Ubicación en segundo plano',
        'Si cambiás de app o bloqueás el teléfono durante el viaje, compartiremos una ubicación cada pocos segundos con los pasajeros que tengan reserva aceptada. El servicio se detendrá cuando finalices el viaje.',
        'Permitir seguimiento',
        'Solo con la app abierta',
        'confirmacion',
      ));
      if (!vigente) {
        await detenerSeguimientoUbicacionFondo(viajeId);
        return;
      }

      permisoFondoRef.current = resultado;
      setPermisoFondo(resultado);
      if (resultado !== 'activo') {
        await detenerSeguimientoUbicacionFondo(viajeId);
        return;
      }
      if (AppState.currentState !== 'active') {
        await activarSeguimientoUbicacionFondo(viajeId);
      }
    };

    void prepararFondo().catch(() => {
      if (!vigente) return;
      permisoFondoRef.current = 'solo-primer-plano';
      setPermisoFondo('solo-primer-plano');
      setError('El GPS seguirá activo con la pantalla abierta; no se pudo habilitar la ubicación en segundo plano.');
    });

    suscripcionAppState = AppState.addEventListener('change', siguienteEstado => {
      if (modo !== 'conductor' || !activo) return;
      if (siguienteEstado === 'background') {
        if (permisoFondoRef.current === 'activo') {
          void activarSeguimientoUbicacionFondo(viajeId).catch(() => {
            setError('No se pudo mantener el GPS en segundo plano. Dejá abierta la pantalla de seguimiento.');
          });
        }
      } else if (siguienteEstado === 'active') {
        void pausarSeguimientoUbicacionFondo().catch(() => undefined);
      }
    });

    return () => {
      vigente = false;
      suscripcionAppState?.remove();
      if (conservarFondoAlSalir.current && permisoFondoRef.current === 'activo') {
        // Al salir de la pantalla durante un viaje activo, el servicio sigue hasta que el backend lo finalice.
        void activarSeguimientoUbicacionFondo(viajeId).catch(() => undefined);
      } else {
        void detenerSeguimientoUbicacionFondo(viajeId);
      }
    };
  }, [modo, activo, viajeId, estadoViaje, preguntar, setError]);

  return { permisoFondo };
}
