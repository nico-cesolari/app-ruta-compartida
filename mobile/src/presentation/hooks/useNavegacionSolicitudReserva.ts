// Archivo: mobile/src/presentation/hooks/useNavegacionSolicitudReserva.ts
import { useCallback, type Dispatch, type SetStateAction } from 'react';
import type { Ride } from '../../modules/viajes';
import type { AccionEstadoReservaViaje } from '../../modules/reservas';

export type PasoReservaWizard = 1 | 2 | 3 | 4;

interface OpcionesNavegacionSolicitudReserva {
  paso: PasoReservaWizard;
  setPaso: Dispatch<SetStateAction<PasoReservaWizard>>;
  viaje: Ride | null;
  cantidadSeleccionada: number;
  asientosDisponibles: number;
  asientosSeleccionados: string[];
  viajaConMascota: boolean;
  detalleMascotas: string;
  viajaConBebe: boolean;
  confirmoCondicionesBebe: boolean;
  motivoViaje: string | null;
  detalleMotivoViaje: string;
  pasajerosListos: boolean;
  dispatch: Dispatch<AccionEstadoReservaViaje>;
}

/** Navegación y validaciones entre los cuatro pasos de la solicitud de reserva. */
export function useNavegacionSolicitudReserva({
  paso,
  setPaso,
  viaje,
  cantidadSeleccionada,
  asientosDisponibles,
  asientosSeleccionados,
  viajaConMascota,
  detalleMascotas,
  viajaConBebe,
  confirmoCondicionesBebe,
  motivoViaje,
  detalleMotivoViaje,
  pasajerosListos,
  dispatch,
}: OpcionesNavegacionSolicitudReserva) {
  const tienePasoAcompanantes = Boolean(viaje?.aceptaMascotas || viaje?.aceptaBebes);

  const volver = useCallback(() => {
    setPaso(actual => {
      if (actual === 4) {
        return 3;
      }
      if (actual === 3) return tienePasoAcompanantes ? 2 : 1;
      return 1;
    });
  }, [setPaso]);

  const continuar = useCallback(() => {
    if (paso === 1 && (cantidadSeleccionada === 0 || asientosDisponibles <= 0)) return;
    if (paso === 2) {
      if (viajaConMascota && detalleMascotas.trim().length < 3) {
        dispatch({
          tipo: 'error-validacion',
          mensaje: 'Describí el tipo o tamaño de la mascota y cómo viajará.',
        });
        return;
      }
      if (viajaConBebe && !confirmoCondicionesBebe) {
        dispatch({
          tipo: 'error-validacion',
          mensaje: 'Confirmá la coordinación del espacio y el sistema de retención infantil.',
        });
        return;
      }
    }
    if (paso === 3 && !motivoViaje) {
      dispatch({ tipo: 'error-validacion', mensaje: 'Seleccioná el motivo de tu viaje para continuar al resumen.' });
      return;
    }
    if (paso === 3 && motivoViaje === 'otro' && detalleMotivoViaje.trim().length < 3) {
      dispatch({ tipo: 'error-validacion', mensaje: 'Contanos cuál es el motivo de tu viaje (al menos 3 caracteres).' });
      return;
    }
    if (paso === 3 && !pasajerosListos) {
      dispatch({
        tipo: 'error-validacion',
        mensaje: 'Completá los datos de cada pasajero y elegí un método de pago para continuar al resumen.',
      });
      return;
    }
    dispatch({ tipo: 'seleccionar-asientos', asientos: [...asientosSeleccionados] });
    setPaso(actual => {
      if (actual === 1) return tienePasoAcompanantes ? 2 : 3;
      if (actual === 2) return 3;
      return 4;
    });
  }, [
    asientosDisponibles, asientosSeleccionados, cantidadSeleccionada,
    confirmoCondicionesBebe, detalleMascotas, dispatch, motivoViaje, detalleMotivoViaje, pasajerosListos,
    paso, setPaso, tienePasoAcompanantes, viajaConBebe, viajaConMascota,
  ]);

  return { volver, continuar };
}
