// Archivo: mobile/src/presentation/hooks/useSeleccionAsientosReserva.ts
import { useCallback, type Dispatch, type SetStateAction } from 'react';
import type { User } from '../../modules/identidad';
import type { PasajeroReservaBorrador } from '../../modules/reservas';
import type { AccionEstadoReservaViaje } from '../../modules/reservas';

interface OpcionesSeleccionAsientosReserva {
  pasajeros: PasajeroReservaBorrador[];
  setPasajeros: Dispatch<SetStateAction<PasajeroReservaBorrador[]>>;
  dispatch: Dispatch<AccionEstadoReservaViaje>;
  usuario: User | null;
  crearBorradorPasajero: (indice: number) => PasajeroReservaBorrador;
  seleccionarYo: (indice: number) => void;
}

/** Sincroniza asientos elegidos con borradores de pasajeros y precarga al titular. */
export function useSeleccionAsientosReserva({
  pasajeros,
  setPasajeros,
  dispatch,
  usuario,
  crearBorradorPasajero,
  seleccionarYo,
}: OpcionesSeleccionAsientosReserva) {
  const alCambiarAsientos = useCallback((ids: string[]) => {
    dispatch({ tipo: 'seleccionar-asientos', asientos: ids });
    const eraPrimeraSeleccion = pasajeros.length === 0;
    setPasajeros(actuales => ids.map((_, indice) =>
      actuales[indice] ?? crearBorradorPasajero(indice),
    ));
    if (eraPrimeraSeleccion && ids.length > 0 && usuario) seleccionarYo(0);
  }, [crearBorradorPasajero, dispatch, pasajeros.length, seleccionarYo, setPasajeros, usuario]);

  return { alCambiarAsientos };
}
