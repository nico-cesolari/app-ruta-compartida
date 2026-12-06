/**
 * Archivo: mobile/src/core/location/SeguimientoViajeTask.ts
 * Responsabilidad: Abstrae capacidad transversal «seguimiento viaje task».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { leerTokenSesionSeguro } from '../storage/SecureTokenStorage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppConfig } from '../config/AppConfig';
import { normalizarSeguimientoViaje } from './SesionesUbicacion';

export const TAREA_UBICACION_VIAJE = 'ruta-compartida-viaje-ubicacion';
const CLAVE_VIAJE_ACTIVO = 'ruta_compartida:seguimiento_viaje_activo';

interface SeguimientoGuardado {
  viajeId: string;
}

export type PermisoSeguimientoFondo = 'activo' | 'solo-primer-plano' | 'expo-go';

function esExpoGo(): boolean {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

async function leerSeguimiento(): Promise<SeguimientoGuardado | null> {
  let contenido: string | null;
  try {
    contenido = await AsyncStorage.getItem(CLAVE_VIAJE_ACTIVO);
  } catch {
    // Sin estado confiable no se debe continuar capturando ni enviando ubicaciones.
    return null;
  }
  if (!contenido) return null;
  try {
    // No confiamos en la URL persistida por versiones anteriores: puede estar
    // desactualizada o alterada. El destino de red siempre sale de AppConfig.
    return normalizarSeguimientoViaje(JSON.parse(contenido));
  } catch {
    return null;
  }
}

async function pararServicioNativo(): Promise<void> {
  try {
    if (!esExpoGo() && await Location.hasStartedLocationUpdatesAsync(TAREA_UBICACION_VIAJE)) {
      await Location.stopLocationUpdatesAsync(TAREA_UBICACION_VIAJE);
    }
  } catch {
    // El viaje igual queda protegido por la validación del servidor aunque falle el cierre local.
  }
}

async function eliminarSeguimientoGuardado(): Promise<void> {
  try {
    await AsyncStorage.removeItem(CLAVE_VIAJE_ACTIVO);
  } catch {
    // El error de persistencia no puede dejar el servicio GPS capturando datos.
  }
  await pararServicioNativo();
}

async function publicarUbicacion(posicion: Location.LocationObject): Promise<void> {
  const seguimiento = await leerSeguimiento();
  if (!seguimiento) {
    await pararServicioNativo();
    return;
  }

  let token: string | null = null;
  try {
    token = await leerTokenSesionSeguro();
  } catch {
    // Un Keychain/Keystore inaccesible se trata como una sesión no disponible.
  }
  if (!token) {
    await eliminarSeguimientoGuardado();
    return;
  }

  const respuesta = await fetch(
    `${AppConfig.apiBaseUrl}/viajes/${encodeURIComponent(seguimiento.viajeId)}/ubicacion`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        latitud: posicion.coords.latitude,
        longitud: posicion.coords.longitude,
        rumbo: typeof posicion.coords.heading === 'number' && posicion.coords.heading >= 0
          ? posicion.coords.heading : null,
        velocidad: typeof posicion.coords.speed === 'number' && posicion.coords.speed >= 0
          ? posicion.coords.speed : null,
        precision_m: posicion.coords.accuracy ?? null,
      }),
    },
  );

  // Un viaje cerrado, una sesión vencida o un acceso revocado no deben seguir generando GPS.
  if ([401, 403, 404, 409].includes(respuesta.status)) {
    await eliminarSeguimientoGuardado();
  }
}

/** TaskManager define la tarea en el scope del módulo para que esté registrada al reabrir la app. */
TaskManager.defineTask(TAREA_UBICACION_VIAJE, async ({ data, error }) => {
  if (error) return;
  const ubicaciones = (data as { locations?: Location.LocationObject[] } | undefined)?.locations;
  const ultima = ubicaciones?.[ubicaciones.length - 1];
  if (!ultima) return;
  try {
    await publicarUbicacion(ultima);
  } catch {
    // Conserva la tarea si falla la red; la siguiente ubicación reintentará el POST.
  }
});

/** Pide permiso en segundo plano después del permiso foreground y guarda solo el viaje activo. */
export async function prepararSeguimientoUbicacionFondo(
  viajeId: string,
  confirmarPermisoSegundoPlano?: () => Promise<boolean>,
): Promise<PermisoSeguimientoFondo> {
  if (esExpoGo()) return 'expo-go';

  try {
    const primerPlano = await Location.getForegroundPermissionsAsync();
    if (primerPlano.status !== 'granted') return 'solo-primer-plano';

    let permiso = await Location.getBackgroundPermissionsAsync();
    if (permiso.status !== 'granted') {
      // La tarea de ubicación puede ejecutarse fuera de React; la UI inyecta la confirmación.
      if (!confirmarPermisoSegundoPlano || !(await confirmarPermisoSegundoPlano())) {
        return 'solo-primer-plano';
      }
      permiso = await Location.requestBackgroundPermissionsAsync();
    }

    if (permiso.status !== 'granted') return 'solo-primer-plano';

    // Solo persistimos el ID; nunca una URL que luego pueda controlar el destino del bearer token.
    await AsyncStorage.setItem(CLAVE_VIAJE_ACTIVO, JSON.stringify({ viajeId } satisfies SeguimientoGuardado));
    return 'activo';
  } catch {
    return 'solo-primer-plano';
  }
}

/** Activa el foreground service de Android / updates de ubicación de iOS en segundo plano. */
export async function activarSeguimientoUbicacionFondo(viajeId: string): Promise<void> {
  if (esExpoGo()) return;
  const seguimiento = await leerSeguimiento();
  if (!seguimiento || seguimiento.viajeId !== viajeId) return;

  const yaIniciada = await Location.hasStartedLocationUpdatesAsync(TAREA_UBICACION_VIAJE);
  if (yaIniciada) return;

  await Location.startLocationUpdatesAsync(TAREA_UBICACION_VIAJE, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 5000,
    distanceInterval: 10,
    activityType: Location.ActivityType.AutomotiveNavigation,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'Ruta Compartida',
      notificationBody: 'Compartiendo la ubicación del viaje activo.',
      notificationColor: '#C44500',
      killServiceOnDestroy: false,
    },
  });
}

/** Pausa solo el servicio nativo cuando la pantalla vuelve al frente; mantiene el viaje guardado. */
export async function pausarSeguimientoUbicacionFondo(): Promise<void> {
  await pararServicioNativo();
}

/** Elimina el registro y detiene la tarea al finalizar el viaje o cerrar la sesión de seguimiento. */
export async function detenerSeguimientoUbicacionFondo(viajeId?: string): Promise<void> {
  const seguimiento = await leerSeguimiento();
  if (viajeId && seguimiento && seguimiento.viajeId !== viajeId) return;
  await eliminarSeguimientoGuardado();
}
