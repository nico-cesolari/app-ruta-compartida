// Archivo: mobile/src/modules/identidad/domain/User.ts
/**
 * Perfil público y atributos estables de la identidad autenticada.
 */
export interface User {
  googleId: string;
  email: string;
  nombre: string;
  nombreConfirmado?: boolean;
  foto?: string;
  telefono?: string;
  ciudad?: string;
  bio?: string;
  fechaNacimiento?: string;
}

/** Campos del perfil editables por la persona autenticada. */
export interface CambiosPerfil {
  nombre?: string;
  telefono?: string;
  ciudad?: string;
  bio?: string;
  foto?: string;
  fechaNacimiento?: string | null;
}
