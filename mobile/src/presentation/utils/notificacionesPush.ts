// Archivo: mobile/src/presentation/utils/notificacionesPush.ts
/**
 * Piloto: el registro de push remotos queda desactivado.
 * La bandeja interna de notificaciones sigue funcionando mediante la API.
 * Para reactivar push, restaurar este adaptador y habilitar la variable del backend.
 */
import { container } from '../../di/container';

const CLAVE_PUSH_TOKEN = 'push_token';

/** No solicita permisos ni registra dispositivos durante el piloto. */
export async function registrarTokenPush(): Promise<void> {
  await darDeBajaTokenPush();
}

/** Conserva el contrato de los consumidores sin pedir autorización remota. */
export async function registrarTokenPushSiAutorizado(
  sigueVigente: () => boolean = () => true,
): Promise<void> {
  if (!sigueVigente()) return;
  await darDeBajaTokenPush();
}

/** Intenta retirar un token antiguo; un fallo no debe bloquear el inicio de sesión. */
export async function darDeBajaTokenPush(): Promise<void> {
  try {
    const token = await container.storage.get(CLAVE_PUSH_TOKEN);
    if (!token) return;
    await container.viajesApi.darDeBajaTokenPush(token);
    await container.storage.remove(CLAVE_PUSH_TOKEN);
  } catch {
    // El backend también bloquea la entrega remota mientras el piloto esté desactivado.
  }
}
