/**
 * Archivo: mobile/src/core/location/SeguimientoViajeTask.ts
 * Compatibilidad: detiene tareas GPS heredadas sin iniciar seguimiento en segundo plano.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

export const TAREA_UBICACION_VIAJE = 'ruta-compartida-viaje-ubicacion';

export type PermisoSeguimientoFondo = 'activo' | 'solo-primer-plano' | 'expo-go';

async function pararServicioNativo(): Promise<void> {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TAREA_UBICACION_VIAJE)) {
      await Location.stopLocationUpdatesAsync(TAREA_UBICACION_VIAJE);
    }
  } catch {
    // En dispositivos sin una tarea heredada, el cierre es una operación inocua.
  }
}

/**
 * Si una versión anterior dejó un servicio activo, su callback solo lo detiene.
 * Nunca lee coordenadas, persiste viajes ni envía posiciones desde TaskManager.
 */
TaskManager.defineTask(TAREA_UBICACION_VIAJE, async () => {
  await pararServicioNativo();
});

// Limpieza de migración: apaga cualquier servicio nativo que haya quedado activo.
void pararServicioNativo();

/** Compatibilidad con llamadas antiguas: el seguimiento en segundo plano está deshabilitado. */
export async function prepararSeguimientoUbicacionFondo(
  _viajeId: string,
  _confirmarPermisoSegundoPlano?: () => Promise<boolean>,
): Promise<PermisoSeguimientoFondo> {
  return 'solo-primer-plano';
}

/** Compatibilidad con llamadas antiguas: solo detiene un servicio heredado. */
export async function activarSeguimientoUbicacionFondo(_viajeId: string): Promise<void> {
  await pararServicioNativo();
}

/** Pausa y elimina cualquier servicio de ubicación en segundo plano heredado. */
export async function pausarSeguimientoUbicacionFondo(): Promise<void> {
  await pararServicioNativo();
}

/** Detiene de forma segura cualquier servicio antiguo al finalizar un viaje. */
export async function detenerSeguimientoUbicacionFondo(_viajeId?: string): Promise<void> {
  await pararServicioNativo();
}
