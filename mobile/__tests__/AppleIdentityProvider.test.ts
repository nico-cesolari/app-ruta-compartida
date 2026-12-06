/**
 * Archivo: mobile/__tests__/AppleIdentityProvider.test.ts
 * Responsabilidad: Verifica el comportamiento de «apple identity provider.test».
 * Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
 * Principio SOLID: SRP: un escenario observable por prueba.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import * as AppleAuthentication from 'expo-apple-authentication';
import { AppleIdentityProvider } from '../src/data/datasources/AppleIdentityProvider';

describe('AppleIdentityProvider en Expo Go', () => {
  const proveedor = new AppleIdentityProvider();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(AppleAuthentication.isAvailableAsync).mockResolvedValue(true);
    jest.mocked(AppleAuthentication.signInAsync).mockResolvedValue({
      identityToken: 'identity-token-apple',
      authorizationCode: null,
      email: 'persona@example.com',
      fullName: null,
      realUserStatus: AppleAuthentication.AppleAuthenticationUserDetectionStatus.UNSUPPORTED,
      state: null,
      user: 'apple-user-id',
    });
  });

  it('devuelve el identity token para validarlo en el backend', async () => {
    await expect(proveedor.iniciarSesion()).resolves.toBe('identity-token-apple');
    expect(AppleAuthentication.signInAsync).toHaveBeenCalledWith({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
  });

  it('explica si Apple Sign In no está disponible', async () => {
    jest.mocked(AppleAuthentication.isAvailableAsync).mockResolvedValue(false);
    await expect(proveedor.iniciarSesion()).rejects.toThrow(/solo está disponible en un dispositivo iOS/);
    expect(AppleAuthentication.signInAsync).not.toHaveBeenCalled();
  });

  it('trata la cancelación como una acción normal del usuario', async () => {
    jest.mocked(AppleAuthentication.signInAsync).mockRejectedValue(
      Object.assign(new Error('cancelled'), { code: 'ERR_REQUEST_CANCELED' }),
    );
    await expect(proveedor.iniciarSesion()).rejects.toMatchObject({ code: 'CANCELADO' });
  });
});
