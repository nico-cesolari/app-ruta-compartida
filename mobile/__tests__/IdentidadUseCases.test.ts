// Archivo: mobile/__tests__/IdentidadUseCases.test.ts
import {
  esCorreoValido,
  esContrasenaValida,
  errorCorreo,
  errorContrasena,
  errorConfirmacion,
  LARGO_MINIMO_CONTRASENA,
  RegisterWithEmailUseCase,
  RequestPasswordRecoveryUseCase,
  ResetPasswordUseCase,
  SignInWithEmailUseCase,
} from '../src/modules/identidad';
import type { AuthRepository } from '../src/modules/identidad';

describe('módulo Identidad: reglas de credenciales', () => {
  it('valida correos sin aceptar espacios ni formatos incompletos', () => {
    expect(esCorreoValido(' persona@correo.com ')).toBe(true);
    expect(esCorreoValido('persona@correo')).toBe(false);
    expect(esCorreoValido('persona correo.com')).toBe(false);
    expect(errorCorreo('')).toBe('Falta ingresar tu correo electrónico.');
  });

  it('aplica el mínimo de contraseña solo al registro', () => {
    expect(LARGO_MINIMO_CONTRASENA).toBe(6);
    expect(esContrasenaValida('12345')).toBe(false);
    expect(esContrasenaValida('123456')).toBe(true);
    expect(errorContrasena('123', false)).toBeUndefined();
    expect(errorContrasena('123', true)).toContain('al menos 6');
  });

  it('valida confirmación sin modificar la contraseña original', () => {
    expect(errorConfirmacion('secreto', 'secreto')).toBeUndefined();
    expect(errorConfirmacion('secreto', 'distinto')).toBe('Las contraseñas no coinciden.');
  });
});

describe('módulo Identidad: casos de uso', () => {
  it('normaliza el correo al iniciar sesión y conserva la contraseña', async () => {
    const iniciarSesionConCorreo = jest.fn().mockResolvedValue({ token: 'jwt' });
    const auth = { iniciarSesionConCorreo } as unknown as AuthRepository;
    const caso = new SignInWithEmailUseCase(auth);

    await caso.ejecutar(' Persona@Correo.com ', 'secreto');

    expect(iniciarSesionConCorreo).toHaveBeenCalledWith('Persona@Correo.com', 'secreto');
  });

  it('rechaza credenciales inválidas antes de llamar al repositorio', async () => {
    const iniciarSesionConCorreo = jest.fn();
    const caso = new SignInWithEmailUseCase({ iniciarSesionConCorreo } as unknown as AuthRepository);

    await expect(caso.ejecutar('correo-invalido', 'secreto'))
      .rejects.toMatchObject({ code: 'VALIDACION' });
    expect(iniciarSesionConCorreo).not.toHaveBeenCalled();
  });

  it('registra con correo normalizado y exige una contraseña válida', async () => {
    const registrarConCorreo = jest.fn().mockResolvedValue(undefined);
    const auth = { registrarConCorreo } as unknown as AuthRepository;
    const caso = new RegisterWithEmailUseCase(auth);

    await caso.ejecutar(' persona@correo.com ', '123456', '1990-05-12');

    expect(registrarConCorreo).toHaveBeenCalledWith('persona@correo.com', '123456', '1990-05-12');
    await expect(caso.ejecutar('persona@correo.com', '123', '1990-05-12'))
      .rejects.toMatchObject({ code: 'VALIDACION' });
    expect(registrarConCorreo).toHaveBeenCalledTimes(1);
  });

  it('solicita recuperación con correo normalizado en minúsculas', async () => {
    const solicitarRecuperacionContrasena = jest.fn().mockResolvedValue(undefined);
    const caso = new RequestPasswordRecoveryUseCase({
      solicitarRecuperacionContrasena,
    } as unknown as AuthRepository);

    await caso.ejecutar(' PERSONA@CORREO.COM ');

    expect(solicitarRecuperacionContrasena).toHaveBeenCalledWith('persona@correo.com');
  });

  it('no permite restablecer la contraseña con un token vacío', async () => {
    const restablecerContrasena = jest.fn();
    const caso = new ResetPasswordUseCase({
      restablecerContrasena,
    } as unknown as AuthRepository);

    await expect(caso.ejecutar('   ', '123456'))
      .rejects.toMatchObject({ code: 'VALIDACION' });
    expect(restablecerContrasena).not.toHaveBeenCalled();
  });
});
