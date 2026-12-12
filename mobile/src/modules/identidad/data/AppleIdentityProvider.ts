// Archivo: mobile/src/modules/identidad/data/AppleIdentityProvider.ts
/**
 * Archivo: mobile/src/data/datasources/AppleIdentityProvider.ts
 * Responsabilidad: Integra fuente externa «apple identity provider».
 * Diseño de sistemas: Gateway / Adapter.
 * Principio SOLID: DIP: encapsular detalles externos.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import * as AppleAuthentication from 'expo-apple-authentication';
import { AppError } from '../../../core/errors/AppError';
import { IdentityProvider } from '../domain/IdentityProvider';

/** Sign in with Apple usando el módulo oficial incluido en Expo Go para iOS. */
export class AppleIdentityProvider implements IdentityProvider {
  configurar(): void {}

  async iniciarSesion(): Promise<string> {
    let disponible = false;
    try {
      disponible = await AppleAuthentication.isAvailableAsync();
    } catch {
      disponible = false;
    }
    if (!disponible) {
      throw new AppError('Iniciar sesión con Apple solo está disponible en un dispositivo iOS compatible.');
    }

    try {
      const credencial = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credencial.identityToken) {
        throw new AppError('Apple no devolvió el token de identidad. Comprobá la conexión e intentá de nuevo.');
      }
      return credencial.identityToken;
    } catch (error) {
      if (error instanceof AppError) throw error;
      const codigo = typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';
      if (codigo === 'ERR_REQUEST_CANCELED') {
        throw new AppError('Inicio de sesión con Apple cancelado.', 'CANCELADO');
      }
      throw new AppError('No se pudo completar el inicio con Apple. Revisá tu conexión e intentá nuevamente.');
    }
  }

  async cerrarSesion(): Promise<void> {}
}
