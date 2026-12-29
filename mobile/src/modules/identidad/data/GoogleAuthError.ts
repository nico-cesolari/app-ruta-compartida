// Archivo: mobile/src/modules/identidad/data/GoogleAuthError.ts
/**
 * Diagnósticos y mensajes de error del proveedor nativo de Google.
 */
import { AppError } from '../../../core/errors/AppError';

export interface DiagnosticoGoogleAndroid {
  playServicesStatus?: number;
  playServicesVersion?: string;
  nativeExceptionType?: string;
  nativeMessage?: string;
}

export interface ErrorGoogleProveedor {
  code: string;
  message: string;
  android?: DiagnosticoGoogleAndroid;
}

/** Traduce errores nativos a mensajes accionables sin exponer detalles técnicos al usuario. */
export function convertirErrorGoogle(error: ErrorGoogleProveedor): AppError {
  if (error.code === 'CANCELLED') {
    return new AppError('Inicio de sesión con Google cancelado.', 'CANCELADO');
  }
  if (error.code === 'NO_CREDENTIALS') {
    return new AppError(
      'No encontramos una cuenta de Google disponible en este dispositivo. Agregá una cuenta e intentá de nuevo.',
      'NO_AUTORIZADO',
    );
  }
  if (error.code === 'PLAY_SERVICES_MISSING' || error.code === 'PLAY_SERVICES_DISABLED') {
    return new AppError(
      'Este dispositivo necesita Google Play Services habilitado para iniciar sesión.',
      'SERVIDOR',
    );
  }
  if (error.code.startsWith('PLAY_SERVICES_')) {
    return new AppError(
      'Actualizá Google Play Services y volvé a intentar iniciar sesión.',
      'SERVIDOR',
    );
  }
  if (error.code === 'CREDENTIAL_PROVIDER_UNAVAILABLE') {
    return new AppError(
      'Google no pudo validar la configuración de esta instalación. Revisá el paquete Android y la huella SHA-1 del certificado del APK en Google Cloud.',
      'SERVIDOR',
    );
  }
  if (error.code === 'NO_ACTIVE_WINDOW') {
    return new AppError(
      'No se pudo abrir Google porque Ruta Compartida no estaba activa. Volvé a la app e intentá nuevamente.',
      'VALIDACION',
    );
  }
  return new AppError(
    'Google no pudo autenticar esta cuenta. Revisá la configuración OAuth y volvé a intentar.',
    'NO_AUTORIZADO',
  );
}
