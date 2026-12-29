// Archivo: mobile/src/modules/identidad/data/GoogleIdentityProvider.ts
/**
 * Adaptador nativo de Google Identity con Credential Manager en Android.
 * Requiere Expo Development Build y las credenciales del mismo proyecto Google.
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { AppConfig } from '../../../core/config/AppConfig';
import { AppError } from '../../../core/errors/AppError';
import { convertirErrorGoogle, type ErrorGoogleProveedor } from './GoogleAuthError';
import type { IdentityProvider } from '../domain/IdentityProvider';

interface GoogleAuthSdk {
  configure(config: { webClientId: string; iosClientId?: string }): void;
  signIn(): Promise<{
    data?: { idToken: string };
    error?: ErrorGoogleProveedor;
  }>;
  signOut(): Promise<void>;
}

type ModuloGoogleNativo = { GoogleAuth?: GoogleAuthSdk };

/** Mantiene una instancia del SDK solo cuando existe un build nativo compatible. */
export class GoogleIdentityProvider implements IdentityProvider {
  private sdk: GoogleAuthSdk | null = null;
  private configurado = false;

  /** Configura el SDK una sola vez; no interrumpe el arranque si aún faltan credenciales. */
  configurar(): void {
    if (
      this.esExpoGo()
      || this.configurado
      || !AppConfig.google.webClientId
      || (Platform.OS === 'ios' && !AppConfig.google.iosClientId)
      || (Platform.OS !== 'ios' && Platform.OS !== 'android')
    ) {
      return;
    }

    try {
      this.configurarSdk();
    } catch (error) {
      this.registrarFalloInesperado(error);
    }
  }

  async iniciarSesion(): Promise<string> {
    this.exigirPlataformaNativa();
    this.exigirClientesConfigurados();

    try {
      this.configurarSdk();

      const resultado = await this.obtenerSdk().signIn();
      if (resultado.error) {
        this.registrarDiagnostico(resultado.error);
        throw convertirErrorGoogle(resultado.error);
      }

      const idToken = resultado.data?.idToken;
      if (!idToken) {
        throw new AppError('Google no devolvió un token de identidad válido.', 'NO_AUTORIZADO');
      }

      return idToken;
    } catch (error) {
      if (error instanceof AppError) throw error;
      this.registrarFalloInesperado(error);
      throw new AppError(
        'No se pudo completar el inicio con Google. Verificá la conexión y la configuración OAuth.',
        'SERVIDOR',
      );
    }
  }

  async cerrarSesion(): Promise<void> {
    if (!this.sdk || !this.configurado) return;
    await this.sdk.signOut();
  }

  private exigirClientesConfigurados(): void {
    if (!AppConfig.google.webClientId) {
      throw new AppError(
        'Falta configurar el cliente OAuth web de Google para este ambiente.',
        'SERVIDOR',
      );
    }

    if (Platform.OS === 'ios' && !AppConfig.google.iosClientId) {
      throw new AppError(
        'Falta configurar el cliente OAuth de iOS de Google. Revisá GOOGLE_CLIENT_ID_IOS en el .env y volvé a generar la app.',
        'SERVIDOR',
      );
    }
  }

  private esExpoGo(): boolean {
    return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  }

  private exigirPlataformaNativa(): void {
    if (this.esExpoGo()) {
      throw new AppError(
        'Google requiere la versión de desarrollo de Ruta Compartida. Expo Go no incluye el módulo nativo.',
        'VALIDACION',
      );
    }

    if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
      throw new AppError('El inicio con Google está disponible en iOS y Android.', 'VALIDACION');
    }
  }

  /** Inicializa el módulo nativo y transforma instalaciones desactualizadas en un error claro. */
  private configurarSdk(): void {
    if (this.configurado) return;

    try {
      const sdk = this.obtenerSdk();
      sdk.configure(this.obtenerConfiguracion());
      this.configurado = true;
    } catch (error) {
      this.registrarFalloInesperado(error);
      if (error instanceof AppError) throw error;
      throw new AppError(
        'Esta instalación no tiene el módulo nativo de Google actualizado. Regenerá e instalá la versión de desarrollo de Ruta Compartida.',
        'VALIDACION',
      );
    }
  }

  private obtenerSdk(): GoogleAuthSdk {
    if (!this.sdk) {
      try {
        const modulo = require('react-native-nitro-google-auth') as ModuloGoogleNativo;
        if (!modulo?.GoogleAuth) {
          throw new Error('El módulo no exportó GoogleAuth.');
        }
        this.sdk = modulo.GoogleAuth;
      } catch {
        throw new AppError(
          'Esta instalación no incluye el módulo nativo de Google. Instalá la versión de desarrollo de Ruta Compartida; Expo Go no es compatible.',
          'VALIDACION',
        );
      }
    }

    return this.sdk;
  }

  private obtenerConfiguracion(): { webClientId: string; iosClientId?: string } {
    return {
      webClientId: AppConfig.google.webClientId,
      ...(AppConfig.google.iosClientId
        ? { iosClientId: AppConfig.google.iosClientId }
        : {}),
    };
  }

  private registrarDiagnostico(error: ErrorGoogleProveedor): void {
    if (!__DEV__) return;
    console.warn('[GoogleAuth] El proveedor devolvió un error.', {
      platform: Platform.OS,
      code: error.code,
      message: error.message,
      android: error.android,
    });
  }

  private registrarFalloInesperado(error: unknown): void {
    if (!__DEV__) return;
    console.warn('[GoogleAuth] Falló la inicialización o llamada nativa.', {
      platform: Platform.OS,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
