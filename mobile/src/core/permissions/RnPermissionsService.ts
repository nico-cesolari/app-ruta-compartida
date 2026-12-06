/**
 * Archivo: mobile/src/core/permissions/RnPermissionsService.ts
 * Responsabilidad: Abstrae capacidad transversal «rn permissions service».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as ImagePicker from 'expo-image-picker';
import { EstadoPermiso, PermissionsService } from './PermissionsService';

function mapear(resultado: string): EstadoPermiso {
  if (resultado === 'granted') return 'concedido';
  if (resultado === 'undetermined' || resultado === 'denied') return 'pendiente';
  return 'bloqueado';
}

function mapearPermisoNotificaciones(resultado: { status: string; canAskAgain: boolean }): EstadoPermiso {
  if (resultado.status === 'granted') return 'concedido';
  if (resultado.status === 'undetermined') return 'pendiente';
  if (resultado.status === 'denied' && resultado.canAskAgain) return 'pendiente';
  return 'bloqueado';
}

/** Permisos mediante Expo APIs; evita depender de bridges nativos propios. */
export class RnPermissionsService implements PermissionsService {
  async ubicacion() {
    return mapear((await Location.getForegroundPermissionsAsync()).status);
  }
  async pedirUbicacion() {
    return mapear((await Location.requestForegroundPermissionsAsync()).status);
  }
  async notificaciones() {
    return mapearPermisoNotificaciones(await Notifications.getPermissionsAsync());
  }
  async pedirNotificaciones() {
    return mapearPermisoNotificaciones(await Notifications.requestPermissionsAsync());
  }
  async galeria() {
    return mapear((await ImagePicker.getMediaLibraryPermissionsAsync()).status);
  }
  async pedirGaleria() {
    return mapear((await ImagePicker.requestMediaLibraryPermissionsAsync()).status);
  }
}
