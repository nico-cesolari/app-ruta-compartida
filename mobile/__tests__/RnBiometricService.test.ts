// Archivo: mobile/__tests__/RnBiometricService.test.ts
/**
 * Verifica que el acceso biométrico no permita reemplazar Face ID por el código del dispositivo.
 */
import * as LocalAuthentication from 'expo-local-authentication';
import { RnBiometricService } from '../src/core/biometrics/RnBiometricService';

describe('RnBiometricService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('desactiva el fallback al código del dispositivo', async () => {
    const autenticar = LocalAuthentication.authenticateAsync as jest.MockedFunction<
      typeof LocalAuthentication.authenticateAsync
    >;
    autenticar.mockResolvedValueOnce({ success: true });

    const servicio = new RnBiometricService();
    await expect(servicio.autenticar('Ingresá con Face ID')).resolves.toBe(true);

    expect(autenticar).toHaveBeenCalledWith(expect.objectContaining({
      promptMessage: 'Ingresá con Face ID',
      disableDeviceFallback: true,
      fallbackLabel: '',
    }));
  });
});
