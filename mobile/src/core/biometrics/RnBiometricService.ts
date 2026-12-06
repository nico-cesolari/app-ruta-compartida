/**
 * Archivo: mobile/src/core/biometrics/RnBiometricService.ts
 * Responsabilidad: Abstrae capacidad transversal «rn biometric service».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import * as LocalAuthentication from 'expo-local-authentication';
import { BiometricService } from './BiometricService';

/** Servicio biométrico nativo; Face ID en iOS requiere instalar el build propio, no Expo Go. */
export class RnBiometricService implements BiometricService {
  async disponible(): Promise<boolean> {
    try {
      return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
    } catch {
      return false;
    }
  }

  async autenticar(motivo: string): Promise<boolean> {
    try {
      const resultado = await LocalAuthentication.authenticateAsync({
        promptMessage: motivo,
        cancelLabel: 'Cancelar',
        fallbackLabel: '',
        disableDeviceFallback: true,
      });
      return resultado.success;
    } catch {
      return false;
    }
  }
}
