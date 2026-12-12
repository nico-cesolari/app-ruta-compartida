// Archivo: mobile/src/modules/identidad/domain/AuthRepository.ts
import type { Session } from './Session';

export interface AuthRepository {
  registrarConCorreo(correo: string, contrasena: string, fechaNacimiento: string): Promise<void>;
  confirmarRegistroConCorreo(correo: string, codigo: string): Promise<Session>;
  reenviarCodigoRegistro(correo: string): Promise<void>;
  solicitarRecuperacionContrasena(correo: string): Promise<void>;
  restablecerContrasena(token: string, contrasena: string): Promise<void>;
  iniciarSesionConCorreo(correo: string, contrasena: string, fechaNacimiento?: string): Promise<Session>;
  iniciarSesionConGoogle(idToken: string, fechaNacimiento?: string): Promise<Session>;
  iniciarSesionConApple(idToken: string, fechaNacimiento?: string): Promise<Session>;
  restaurarSesion(): Promise<Session | null>;
  cerrarSesion(): Promise<void>;
}
