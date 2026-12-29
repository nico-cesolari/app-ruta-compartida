// Archivo: mobile/src/presentation/utils/notificacionesPush.ts
/**
 * Registro y baja del dispositivo para notificaciones push (Expo Push Service).
 * La entrega la decide el backend con RUTA_COMPARTIDA_PUSH_HABILITADO.
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { container } from '../../di/container';

const CLAVE_PUSH_TOKEN = 'push_token';

let registroEnCurso: Promise<void> | null = null;

// Muestra el aviso también cuando la app está abierta.
if (typeof Notifications.setNotificationHandler === 'function') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function registrar(pedirPermiso: boolean, sigueVigente: () => boolean): Promise<void> {
  // Expo Go no admite push remoto.
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'General',
      importance: AndroidImportance.HIGH,
    });
  }
  let permiso = await Notifications.getPermissionsAsync();
  if (!permiso.granted && pedirPermiso) {
    permiso = await Notifications.requestPermissionsAsync();
  }
  if (!permiso.granted || !sigueVigente()) return;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  if (!sigueVigente()) return;

  await container.viajesApi.registrarTokenPush(token, Platform.OS === 'android' ? 'android' : 'ios');
  await container.storage.set(CLAVE_PUSH_TOKEN, token);
}

/** Dos flujos simultáneos comparten un único registro. */
function registrarUnaVez(pedirPermiso: boolean, sigueVigente: () => boolean): Promise<void> {
  if (!registroEnCurso) {
    registroEnCurso = registrar(pedirPermiso, sigueVigente).finally(() => {
      registroEnCurso = null;
    });
  }
  return registroEnCurso;
}

/** Activación explícita: puede pedir el permiso del sistema. */
export function registrarTokenPush(): Promise<void> {
  return registrarUnaVez(true, () => true);
}

/** Registro silencioso al iniciar sesión: solo si el permiso ya fue concedido. */
export function registrarTokenPushSiAutorizado(
  sigueVigente: () => boolean = () => true,
): Promise<void> {
  return registrarUnaVez(false, sigueVigente);
}

/** Retira el dispositivo; un fallo no debe bloquear el cierre de sesión. */
export async function darDeBajaTokenPush(): Promise<void> {
  await registroEnCurso?.catch(() => undefined);
  try {
    const token = await container.storage.get(CLAVE_PUSH_TOKEN);
    if (!token) return;
    await container.viajesApi.darDeBajaTokenPush(token);
    await container.storage.remove(CLAVE_PUSH_TOKEN);
  } catch {
    // Expo invalida los tokens viejos y el backend los depura al enviar.
  }
}
