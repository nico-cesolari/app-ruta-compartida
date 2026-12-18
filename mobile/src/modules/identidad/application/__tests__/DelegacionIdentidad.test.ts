// Archivo: mobile/src/modules/identidad/application/__tests__/DelegacionIdentidad.test.ts
// ¿Para qué sirve? Comprueba que las operaciones de autenticación deleguen sus reglas al backend.
// ¿Qué hace? Verifica que el cliente transmita los datos recibidos y propague las respuestas del repositorio.

import { SignInWithEmailUseCase } from '../IniciarSesionConCorreo';
import { RegisterWithEmailUseCase } from '../RegistrarConCorreo';
import { ResetPasswordUseCase } from '../RestablecerContrasena';
import { RequestPasswordRecoveryUseCase } from '../SolicitarRecuperacionContrasena';
import type { AuthRepository } from '../../domain/AuthRepository';

describe('delegación de operaciones de identidad', () => {
  it('delega el inicio de sesión sin validar credenciales localmente', async () => {
    const iniciarSesionConCorreo = jest.fn().mockResolvedValue({ accessToken: 'sesion' });
    const caso = new SignInWithEmailUseCase({
      iniciarSesionConCorreo,
    } as unknown as AuthRepository);
    const correo = 'correo inválido';
    const contrasena = '';

    await caso.ejecutar(correo, contrasena);

    expect(iniciarSesionConCorreo).toHaveBeenCalledWith(correo, contrasena);
  });

  it('delega el registro sin duplicar las reglas de contraseña del servidor', async () => {
    const registrarConCorreo = jest.fn().mockResolvedValue(undefined);
    const confirmarRegistroConCorreo = jest.fn().mockResolvedValue({ accessToken: 'sesion' });
    const reenviarCodigoRegistro = jest.fn().mockResolvedValue(undefined);
    const caso = new RegisterWithEmailUseCase({
      registrarConCorreo,
      confirmarRegistroConCorreo,
      reenviarCodigoRegistro,
    } as unknown as AuthRepository);

    await caso.ejecutar('correo inválido', '123', '1990-05-12');
    await caso.confirmar('correo inválido', 'abc');
    await caso.reenviar('correo inválido');

    expect(registrarConCorreo).toHaveBeenCalledWith('correo inválido', '123', '1990-05-12');
    expect(confirmarRegistroConCorreo).toHaveBeenCalledWith('correo inválido', 'abc');
    expect(reenviarCodigoRegistro).toHaveBeenCalledWith('correo inválido');
  });

  it('delega la recuperación y el restablecimiento al backend', async () => {
    const solicitarRecuperacionContrasena = jest.fn().mockResolvedValue(undefined);
    const restablecerContrasena = jest.fn().mockResolvedValue(undefined);
    const repositorio = {
      solicitarRecuperacionContrasena,
      restablecerContrasena,
    } as unknown as AuthRepository;
    const recuperar = new RequestPasswordRecoveryUseCase(repositorio);
    const restablecer = new ResetPasswordUseCase(repositorio);

    await recuperar.ejecutar('correo inválido');
    await restablecer.ejecutar('', '1');

    expect(solicitarRecuperacionContrasena).toHaveBeenCalledWith('correo inválido');
    expect(restablecerContrasena).toHaveBeenCalledWith('', '1');
  });
});
