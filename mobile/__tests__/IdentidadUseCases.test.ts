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
    expect(LARGO_MINIMO_CONTRASENA).toBe(15);
    expect(esContrasenaValida('a'.repeat(14))).toBe(false);
    expect(esContrasenaValida('a'.repeat(15))).toBe(true);
    expect(errorContrasena('123', false)).toBeUndefined();
    expect(errorContrasena('123', true)).toContain('al menos 15');
  });

  it('valida confirmación sin modificar la contraseña original', () => {
    expect(errorConfirmacion('secreto', 'secreto')).toBeUndefined();
    expect(errorConfirmacion('secreto', 'distinto')).toBe('Las contraseñas no coinciden.');
  });
});

describe('módulo Identidad: casos de uso', () => {
  it('delega las credenciales al iniciar sesión', async () => {
    const iniciarSesionConCorreo = jest.fn().mockResolvedValue({ token: 'jwt' });
    const auth = { iniciarSesionConCorreo } as unknown as AuthRepository;
    const caso = new SignInWithEmailUseCase(auth);

    await caso.ejecutar('Persona@Correo.com', 'secreto');

    expect(iniciarSesionConCorreo).toHaveBeenCalledWith('Persona@Correo.com', 'secreto');
  });

  it('delega el registro en el repositorio', async () => {
    const registrarConCorreo = jest.fn().mockResolvedValue(undefined);
    const auth = { registrarConCorreo } as unknown as AuthRepository;
    const caso = new RegisterWithEmailUseCase(auth);

    await caso.ejecutar('persona@correo.com', '123456', '1990-05-12');

    expect(registrarConCorreo).toHaveBeenCalledWith('persona@correo.com', '123456', '1990-05-12');
  });

  it('delega la solicitud de recuperación', async () => {
    const solicitarRecuperacionContrasena = jest.fn().mockResolvedValue(undefined);
    const caso = new RequestPasswordRecoveryUseCase({
      solicitarRecuperacionContrasena,
    } as unknown as AuthRepository);

    await caso.ejecutar('persona@correo.com');

    expect(solicitarRecuperacionContrasena).toHaveBeenCalledWith('persona@correo.com');
  });

});
