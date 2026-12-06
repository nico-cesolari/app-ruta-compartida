/**
 * Archivo: mobile/src/core/location/ChatLocationTask.ts
 * Responsabilidad: Abstrae capacidad transversal «chat location task».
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
import {
  normalizarSesionesUbicacion,
  type SesionUbicacionPersistida,
} from './SesionesUbicacion';

const TASK_NAME = 'ruta-compartida-chat-live-location';
const SESSIONS_KEY = 'ruta_compartida:chat_live_sessions';

type SesionGuardada = SesionUbicacionPersistida;
type SesionEntrante = SesionGuardada & { apiBaseUrl?: string };

let suscripcionPrimerPlano: Location.LocationSubscription | null = null;
let iniciandoWatcher: Promise<void> | null = null;
let revisionWatcherPrimerPlano = 0;
let revisionGlobalSeguimientoChat = 0;
const revisionesPorSesion = new Map<string, number>();

interface RevisionInicioSeguimiento {
  global: number;
  sesion: number;
}

function capturarRevisionInicio(sessionId: string): RevisionInicioSeguimiento {
  return {
    global: revisionGlobalSeguimientoChat,
    sesion: revisionesPorSesion.get(sessionId) ?? 0,
  };
}

function inicioSeguimientoVigente(
  sessionId: string,
  revision: RevisionInicioSeguimiento,
): boolean {
  return revision.global === revisionGlobalSeguimientoChat
    && revision.sesion === (revisionesPorSesion.get(sessionId) ?? 0);
}

function invalidarInicioSesion(sessionId: string): void {
  revisionesPorSesion.set(sessionId, (revisionesPorSesion.get(sessionId) ?? 0) + 1);
}

function esExpoGo(): boolean {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

async function leerSesiones(): Promise<SesionGuardada[]> {
  let valor: string | null;
  try {
    valor = await AsyncStorage.getItem(SESSIONS_KEY);
  } catch {
    return [];
  }
  if (!valor) return [];
  try {
    // Se ignora cualquier URL guardada por versiones anteriores: las tareas
    // siempre publican contra el único backend validado por AppConfig.
    return normalizarSesionesUbicacion(JSON.parse(valor));
  } catch {
    return [];
  }
}

/** Envía solo el último punto; no se almacena una ruta histórica en el dispositivo ni en el backend. */
async function publicarUbicacion(posicion: Location.LocationObject): Promise<void> {
  let token: string | null = null;
  try {
    token = await leerTokenSesionSeguro();
  } catch {
    // Una falla de SecureStore equivale a no tener credenciales: el GPS debe detenerse.
  }
  if (!token) {
    await limpiarEstadoLocalUbicacion();
    return;
  }

  const sesiones = await leerSesiones();
  const activas: SesionGuardada[] = [];

  for (const sesion of sesiones) {
    if (Date.parse(sesion.expiresAt) <= Date.now()) continue;
    try {
      const respuesta = await fetch(
        `${AppConfig.apiBaseUrl}/chat/viaje/${encodeURIComponent(sesion.conversationId)}/ubicacion-tiempo-real/${encodeURIComponent(sesion.sessionId)}`,
        {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat: posicion.coords.latitude, lng: posicion.coords.longitude }),
        },
      );
      if (![401, 403, 404, 409].includes(respuesta.status)) activas.push(sesion);
    } catch {
      // En mala señal se conserva la sesión para reintentar con la próxima ubicación.
      activas.push(sesion);
    }
  }

  if (!activas.length) {
    await limpiarEstadoLocalUbicacion();
    return;
  }
  await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(activas));
}

async function asegurarWatcherPrimerPlano(): Promise<void> {
  if (suscripcionPrimerPlano) return;
  if (iniciandoWatcher) {
    await iniciandoWatcher;
    // Si el cierre invalidó el alta que estaba en curso, una nueva sesión puede
    // iniciar su propio watcher después de que el anterior se haya descartado.
    if (!suscripcionPrimerPlano) return asegurarWatcherPrimerPlano();
    return;
  }

  const revision = revisionWatcherPrimerPlano;
  let tarea: Promise<void>;
  tarea = Location.watchPositionAsync(
    { accuracy: Location.Accuracy.Balanced, timeInterval: 10000, distanceInterval: 25 },
    posicion => { void publicarUbicacion(posicion).catch(() => undefined); },
  ).then(suscripcion => {
    if (revision !== revisionWatcherPrimerPlano) {
      // Evita que una promesa tardía reactive GPS luego del cierre de sesión.
      suscripcion.remove();
      return;
    }
    suscripcionPrimerPlano = suscripcion;
  }).finally(() => {
    if (iniciandoWatcher === tarea) iniciandoWatcher = null;
  });
  iniciandoWatcher = tarea;
  return tarea;
}

async function detenerWatcherPrimerPlano(): Promise<void> {
  // Invalida también un alta de watcher que siga pendiente, no solo una suscripción ya creada.
  revisionWatcherPrimerPlano += 1;
  const inicioPendiente = iniciandoWatcher;
  if (inicioPendiente) {
    try {
      await inicioPendiente;
    } catch {
      // Se continúa igualmente con el cierre.
    }
  }

  const suscripcion = suscripcionPrimerPlano;
  suscripcionPrimerPlano = null;
  try {
    suscripcion?.remove();
  } catch {
    // Un error de la suscripción no debe impedir detener el servicio de fondo.
  }
}

/** Detiene ambos mecanismos locales aunque falle la lectura o el borrado del estado. */
async function detenerServiciosUbicacionLocales(): Promise<void> {
  await detenerWatcherPrimerPlano();
  if (esExpoGo()) return;
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TASK_NAME)) {
      await Location.stopLocationUpdatesAsync(TASK_NAME);
    }
  } catch {
    // El servidor mantiene el vencimiento de las sesiones si el SO no permite detenerlas.
  }
}

/** La limpieza local es prioritaria: no depende de que SecureStore o la API respondan. */
async function limpiarEstadoLocalUbicacion(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SESSIONS_KEY);
  } catch {
    // Aun si falla el almacenamiento, se detienen los servicios para no seguir capturando GPS.
  }
  await detenerServiciosUbicacionLocales();
}

/**
 * La tarea se registra al cargar la app. Expo Go usa el watcher de primer plano;
 * las compilaciones de desarrollo también pueden actualizar la ubicación en segundo plano.
 */
TaskManager.defineTask(TASK_NAME, async ({ data, error }) => {
  if (error) return;
  const ubicaciones = (data as { locations?: Location.LocationObject[] } | undefined)?.locations;
  const posicion = ubicaciones?.[ubicaciones.length - 1];
  if (!posicion) return;
  try {
    await publicarUbicacion(posicion);
  } catch {
    // Un error transitorio de almacenamiento/red no debe marcar fallida la tarea
    // del sistema operativo; la próxima ubicación vuelve a intentar el envío.
  }
});

export type ResultadoSeguimientoFondo = 'expo-go' | 'activo' | 'solo-primer-plano';

async function descartarInicioCancelado(sessionId: string): Promise<ResultadoSeguimientoFondo> {
  // Quita solo la sesión cuyo inicio fue invalidado; puede haber otras conversaciones activas.
  await detenerSeguimientoUbicacionChat(sessionId);
  return 'solo-primer-plano';
}

/** Inicia el watcher global y, cuando es posible, la tarea persistente del sistema. */
export async function iniciarSeguimientoUbicacionChat(
  sesion: SesionEntrante,
): Promise<ResultadoSeguimientoFondo> {
  const sesionSegura = normalizarSesionesUbicacion([sesion])[0];
  if (!sesionSegura) {
    throw new Error('La sesión de ubicación recibida no es válida o ya venció.');
  }
  const { sessionId } = sesionSegura;
  const revision = capturarRevisionInicio(sessionId);

  // No se inicia un watcher para una sesión sin una credencial disponible.
  let token: string | null = null;
  try {
    token = await leerTokenSesionSeguro();
  } catch {
    // SecureStore/Keychain inaccesible equivale a sesión no autenticada.
  }
  if (!token) {
    throw new Error('Iniciá sesión nuevamente para compartir tu ubicación.');
  }
  if (!inicioSeguimientoVigente(sessionId, revision)) return 'solo-primer-plano';

  const sesiones = await leerSesiones();
  if (!inicioSeguimientoVigente(sessionId, revision)) return 'solo-primer-plano';
  const nuevas = [
    ...sesiones.filter(x => x.sessionId !== sessionId),
    sesionSegura,
  ];
  await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(nuevas));
  if (!inicioSeguimientoVigente(sessionId, revision)) {
    return descartarInicioCancelado(sessionId);
  }

  try {
    await asegurarWatcherPrimerPlano();
  } catch {
    // La conversación sigue disponible aunque el GPS falle; el backend expira la sesión.
  }
  if (!inicioSeguimientoVigente(sessionId, revision)) {
    return descartarInicioCancelado(sessionId);
  }

  if (esExpoGo()) return 'expo-go';

  let permiso: Location.LocationPermissionResponse;
  try {
    permiso = await Location.getBackgroundPermissionsAsync();
    if (!inicioSeguimientoVigente(sessionId, revision)) {
      return descartarInicioCancelado(sessionId);
    }
    if (permiso.status !== 'granted') {
      permiso = await Location.requestBackgroundPermissionsAsync();
    }
  } catch {
    return 'solo-primer-plano';
  }
  if (!inicioSeguimientoVigente(sessionId, revision)) {
    return descartarInicioCancelado(sessionId);
  }
  if (permiso.status !== 'granted') return 'solo-primer-plano';

  try {
    const iniciada = await Location.hasStartedLocationUpdatesAsync(TASK_NAME);
    if (!inicioSeguimientoVigente(sessionId, revision)) {
      return descartarInicioCancelado(sessionId);
    }
    if (!iniciada) {
      await Location.startLocationUpdatesAsync(TASK_NAME, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 10000,
        distanceInterval: 25,
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: 'Ruta Compartida',
          notificationBody: 'Compartiendo tu ubicación en tiempo real.',
          killServiceOnDestroy: false,
        },
      });
    }

    // El cierre de sesión puede ocurrir mientras el SO crea el servicio. Se
    // vuelve a comprobar al regresar del await y se apaga si ya no hay sesiones.
    if (!inicioSeguimientoVigente(sessionId, revision)) {
      return descartarInicioCancelado(sessionId);
    }
    return 'activo';
  } catch {
    return 'solo-primer-plano';
  }
}

/** Retira una sesión y apaga los watchers cuando ya no quedan sesiones activas. */
export async function detenerSeguimientoUbicacionChat(sessionId: string): Promise<void> {
  invalidarInicioSesion(sessionId);
  try {
    const sesiones = (await leerSesiones()).filter(x => x.sessionId !== sessionId);
    if (!sesiones.length) {
      await limpiarEstadoLocalUbicacion();
      return;
    }
    await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(sesiones));
  } catch {
    // Si el estado local no se puede actualizar, se apagan todos los watchers por seguridad.
    await limpiarEstadoLocalUbicacion();
  }
}

export async function detenerTodosLosSeguimientosChat(): Promise<void> {
  // Invalida también los inicios/permisos/servicios nativos que estén pendientes.
  revisionGlobalSeguimientoChat += 1;
  revisionesPorSesion.clear();
  let sesiones: SesionGuardada[] = [];
  let token: string | null = null;
  try {
    sesiones = await leerSesiones();
  } catch {
    // El borrado y la detención locales siguen siendo obligatorios.
  }
  try {
    token = await leerTokenSesionSeguro();
  } catch {
    // No disponer del token impide revocar en remoto, pero nunca la limpieza local.
  }

  if (token) {
    await Promise.all(sesiones.map(async sesion => {
      try {
        await fetch(
          `${AppConfig.apiBaseUrl}/chat/viaje/${encodeURIComponent(sesion.conversationId)}/ubicacion-tiempo-real/${encodeURIComponent(sesion.sessionId)}`,
          { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } },
        );
      } catch {
        // La sesión igual vence en el servidor.
      }
    }));
  }

  await limpiarEstadoLocalUbicacion();
}
