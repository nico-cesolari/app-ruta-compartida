// Archivo: mobile/src/modules/identidad/index.ts
/**
 * API pública del módulo Identidad.
 * Expone contratos y casos de uso; los adaptadores externos quedan encapsulados.
 */
export type { User, CambiosPerfil } from './domain/User';
export type { Session } from './domain/Session';
export type { AuthRepository } from './domain/AuthRepository';
export type { IdentityProvider } from './domain/IdentityProvider';
export {
  LARGO_MINIMO_CONTRASENA,
  esCorreoValido,
  esContrasenaValida,
  errorCorreo,
  errorContrasena,
  errorConfirmacion,
} from './domain/credenciales';
export { RegisterWithEmailUseCase } from './application/RegistrarConCorreo';
export { RequestPasswordRecoveryUseCase } from './application/SolicitarRecuperacionContrasena';
export { ResetPasswordUseCase } from './application/RestablecerContrasena';
export { RestoreSessionUseCase } from './application/RestaurarSesion';
export { SignInWithAppleUseCase } from './application/IniciarSesionConApple';
export { SignInWithEmailUseCase } from './application/IniciarSesionConCorreo';
export { SignInWithGoogleUseCase } from './application/IniciarSesionConGoogle';
export { SignOutUseCase } from './application/CerrarSesion';

/** Adaptadores de identidad publicados para la raíz de composición. */
export { AppleIdentityProvider } from './data/AppleIdentityProvider';
export { GoogleIdentityProvider } from './data/GoogleIdentityProvider';
export { AuthRemoteDataSource, usuarioDesdeDto } from './data/AuthRemoteDataSource';
export type { UsuarioDto } from './data/AuthRemoteDataSource';
export { AuthRepositoryImpl } from './data/AuthRepositoryImpl';
