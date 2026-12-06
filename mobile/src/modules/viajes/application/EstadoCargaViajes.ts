/**
 * Archivo: mobile/src/modules/viajes/application/EstadoCargaViajes.ts
 * Responsabilidad: Modela los estados de carga de viajes y las acciones que pueden producir una transición.
 * Diseño de sistemas: State / Reducer: convierte acciones en estados excluyentes y mantiene las transiciones deterministas.
 * Principio SOLID: SRP: la representación de carga se separa de las peticiones HTTP y de la UI.
 * @ruta-compartida-doc:v1:start
 * Diseño: Modelo: estado algebraico discriminado; cada variante representa una situación válida y excluyente.
 * Diseño: Transición: reducirEstadoCargaViajes es una función pura (entrada + acción -> nuevo estado), por eso es determinista y testeable.
 * Diseño: Invariante UX: una recarga conserva el listado previo; un error no obliga a vaciar la pantalla.
 * @ruta-compartida-doc:v1:end
 */
import type { Ride } from '../domain/Ride';

export type EstadoCargaViajes =
  | { estado: 'cargando'; viajes: Ride[] }
  | { estado: 'listo'; viajes: Ride[] }
  | { estado: 'error'; viajes: Ride[]; mensaje: string };

export type AccionCargaViajes =
  | { tipo: 'iniciar' }
  | { tipo: 'actualizar' }
  | { tipo: 'exito'; viajes: Ride[] }
  | { tipo: 'agregar'; viajes: Ride[] }
  | { tipo: 'fallo'; mensaje: string };

export const ESTADO_CARGA_VIAJES_INICIAL: EstadoCargaViajes = {
  estado: 'cargando',
  viajes: [],
};

/** Máquina de estados pura para la carga: loading, success y error son excluyentes. */
export function reducirEstadoCargaViajes(
  estadoActual: EstadoCargaViajes,
  accion: AccionCargaViajes,
): EstadoCargaViajes {
  switch (accion.tipo) {
    case 'iniciar':
      return { estado: 'cargando', viajes: estadoActual.viajes };
    case 'actualizar':
      return { estado: 'listo', viajes: estadoActual.viajes };
    case 'exito':
      return { estado: 'listo', viajes: accion.viajes };
    case 'agregar': {
      const idsExistentes = new Set(estadoActual.viajes.map(viaje => viaje.id));
      const nuevos = accion.viajes.filter(viaje => {
        if (idsExistentes.has(viaje.id)) return false;
        idsExistentes.add(viaje.id);
        return true;
      });
      return { estado: 'listo', viajes: [...estadoActual.viajes, ...nuevos] };
    }
    case 'fallo':
      return { estado: 'error', viajes: estadoActual.viajes, mensaje: accion.mensaje };
    default: {
      const accionNoValida: never = accion;
      return accionNoValida;
    }
  }
}
