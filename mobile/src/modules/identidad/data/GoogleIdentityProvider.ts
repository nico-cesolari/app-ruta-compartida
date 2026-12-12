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

type ModuloGoogleNativo = { GoogleAuth: GoogleAuthSdk };

/** Mantiene una instancia del SDK solo cuando existe un build nativo compatible. */
export class GoogleIdentityProvider implements IdentityProvider {
  private sdk: GoogleAuthSdk | null = null;
  private configurado = false;

  configurar(): void {
    if (this.esExpoGo() || !AppConfig.google.webClientId) return;
    this.obtenerSdk().configure(this.obtenerConfiguracion());
    this.configurado = true;
  }

  async iniciarSesion(): Promise<string> {
    this.exigirPlataformaNativa();
    this.exigirClienteWebConfigurado();
    this.configurar();

    try {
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

  private exigirClienteWebConfigurado(): void {
    if (!AppConfig.google.webClientId) {
      throw new AppError(
        'Falta configurar el cliente OAuth web de Google para este ambiente.',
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

  private obtenerSdk(): GoogleAuthSdk {
    if (!this.sdk) {
      const modulo = require('react-native-nitro-google-auth') as ModuloGoogleNativo;
      this.sdk = modulo.GoogleAuth;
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
    console.warn('[GoogleAuth] Falló la llamada nativa.', {
      platform: Platform.OS,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
