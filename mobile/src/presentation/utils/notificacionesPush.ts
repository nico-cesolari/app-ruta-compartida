/**
 * Archivo: mobile/src/presentation/utils/notificacionesPush.ts
 * Responsabilidad: Define configuración de herramienta «notificaciones push».
 * Diseño de sistemas: Configuración declarativa versionada.
 * Principio SOLID: SRP: un objetivo por archivo.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import {
  AndroidImportance,
  getExpoPushTokenAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';
import { container } from '../../di/container';

const CLAVE_PUSH_TOKEN = 'push_token';
let registroPushEnCurso: Promise<void> | null = null;

setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function registrarTokenPushInterno(): Promise<void> {
  if (!Device.isDevice) {
    throw new Error('Las notificaciones push solo se pueden probar en un dispositivo físico.');
  }
  const seEjecutaEnExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient
    && Constants.expoGoConfig !== null;
  if (seEjecutaEnExpoGo) {
    throw new Error('Expo Go no admite notificaciones push remotas en esta configuración. Instalá una versión nativa de Ruta Compartida.');
  }

  if (Platform.OS === 'android') {
    await setNotificationChannelAsync('default', {
      name: 'General',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#EA580C',
    });
  }

  let permisos = await getPermissionsAsync();
  if (permisos.status !== 'granted') {
    permisos = await requestPermissionsAsync();
  }
  if (permisos.status !== 'granted') {
    throw new Error('No se concedió el permiso. Podés habilitarlo desde los ajustes del dispositivo.');
  }

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    throw new Error('Falta vincular la app con un proyecto EAS. Hay que ejecutar «eas init» y configurar el projectId antes de registrar el dispositivo.');
  }

  const { data: token } = await getExpoPushTokenAsync({ projectId });
  await container.viajesApi.registrarTokenPush(token, Platform.OS === 'ios' ? 'ios' : 'android');
  await container.storage.set(CLAVE_PUSH_TOKEN, token);
}

/**
 * Deduplica altas simultáneas desde Configuración y restauración de sesión.
 * Todos los consumidores esperan la misma operación y el mismo resultado.
 */
export function registrarTokenPush(): Promise<void> {
  if (registroPushEnCurso) return registroPushEnCurso;

  const operacion = registrarTokenPushInterno();
  registroPushEnCurso = operacion;
  void operacion.finally(() => {
    if (registroPushEnCurso === operacion) registroPushEnCurso = null;
  }).catch(() => undefined);
  return operacion;
}

/** Reasocia el token después de iniciar sesión, pero nunca solicita permiso por sorpresa. */
export async function registrarTokenPushSiAutorizado(
  sigueVigente: () => boolean = () => true,
): Promise<void> {
  const permisos = await getPermissionsAsync();
  if (!sigueVigente() || permisos.status !== 'granted') return;
  await registrarTokenPush();
}

export async function darDeBajaTokenPush(): Promise<void> {
  // Espera a que termine un alta iniciada antes del logout; luego elimina
  // la asociación ya persistida en el servidor y el almacenamiento local.
  await registroPushEnCurso?.catch(() => undefined);
  const token = await container.storage.get(CLAVE_PUSH_TOKEN);
  if (!token) return;
  await container.viajesApi.darDeBajaTokenPush(token);
  await container.storage.remove(CLAVE_PUSH_TOKEN);
}
