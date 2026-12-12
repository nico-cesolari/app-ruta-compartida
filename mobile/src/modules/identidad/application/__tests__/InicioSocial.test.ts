// Archivo: mobile/src/modules/identidad/application/__tests__/InicioSocial.test.ts
import { AppError } from '../../../../core/errors/AppError';
import { SignInWithAppleUseCase } from '../IniciarSesionConApple';
import { SignInWithGoogleUseCase } from '../IniciarSesionConGoogle';
import type { AuthRepository } from '../../domain/AuthRepository';
import type { IdentityProvider } from '../../domain/IdentityProvider';

const sesion = {
  token: 'access-token',
  refreshToken: 'refresh-token',
  usuario: {
    googleId: 'usuario-social',
    email: 'persona@example.com',
    nombre: 'Persona',
  },
};

describe('inicio de sesión social con verificación de edad condicional', () => {
  it('reutiliza el token de Google al completar la edad de una cuenta nueva', async () => {
    const identidad = { iniciarSesion: jest.fn().mockResolvedValue('google-id-token') };
    const auth = {
      iniciarSesionConGoogle: jest.fn()
        .mockRejectedValueOnce(new AppError('Edad requerida', 'EDAD_REQUERIDA'))
        .mockResolvedValueOnce(sesion),
    } as unknown as AuthRepository;
    const caso = new SignInWithGoogleUseCase(identidad as unknown as IdentityProvider, auth);

    await expect(caso.ejecutar()).rejects.toMatchObject({ code: 'EDAD_REQUERIDA' });
    await expect(caso.ejecutar('1990-01-01')).resolves.toEqual(sesion);

    expect(identidad.iniciarSesion).toHaveBeenCalledTimes(1);
    expect(auth.iniciarSesionConGoogle).toHaveBeenNthCalledWith(1, 'google-id-token');
    expect(auth.iniciarSesionConGoogle).toHaveBeenNthCalledWith(2, 'google-id-token', '1990-01-01');
  });

  it('reutiliza el token de Apple al completar la edad de una cuenta nueva', async () => {
    const identidad = { iniciarSesion: jest.fn().mockResolvedValue('apple-id-token') };
    const auth = {
      iniciarSesionConApple: jest.fn()
        .mockRejectedValueOnce(new AppError('Edad requerida', 'EDAD_REQUERIDA'))
        .mockResolvedValueOnce(sesion),
    } as unknown as AuthRepository;
    const caso = new SignInWithAppleUseCase(identidad as unknown as IdentityProvider, auth);

    await expect(caso.ejecutar()).rejects.toMatchObject({ code: 'EDAD_REQUERIDA' });
    await expect(caso.ejecutar('1990-01-01')).resolves.toEqual(sesion);

    expect(identidad.iniciarSesion).toHaveBeenCalledTimes(1);
    expect(auth.iniciarSesionConApple).toHaveBeenNthCalledWith(1, 'apple-id-token');
    expect(auth.iniciarSesionConApple).toHaveBeenNthCalledWith(2, 'apple-id-token', '1990-01-01');
  });
});
