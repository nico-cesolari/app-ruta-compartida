// Archivo: mobile/src/modules/identidad/domain/credenciales.ts
export const LARGO_MINIMO_CONTRASENA = 15;
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function esCorreoValido(correo: string): boolean {
  return REGEX_CORREO.test(correo.trim());
}

export function esContrasenaValida(contrasena: string): boolean {
  return contrasena.length >= LARGO_MINIMO_CONTRASENA
    && contrasena.length <= 128
    && !/\s/.test(contrasena);
}

export function errorCorreo(correo: string): string | undefined {
  if (correo.trim().length === 0) return 'Falta ingresar tu correo electrónico.';
  return esCorreoValido(correo) ? undefined : 'El correo no es válido (ej: nombre@correo.com).';
}

/** No acepta espacios en ningún flujo; el largo mínimo se exige al crear/restablecer la clave. */
export function errorContrasena(contrasena: string, esRegistro: boolean): string | undefined {
  if (contrasena.length === 0) return 'Falta ingresar tu contraseña.';
  if (/\s/.test(contrasena)) return 'La contraseña no puede contener espacios.';
  if (contrasena.length > 128) return 'La contraseña no puede superar los 128 caracteres.';
  if (esRegistro && contrasena.length < LARGO_MINIMO_CONTRASENA) {
    return `Faltan caracteres: usá al menos ${LARGO_MINIMO_CONTRASENA} caracteres.`;
  }
  return undefined;
}

export function errorConfirmacion(contrasena: string, confirmacion: string): string | undefined {
  if (confirmacion.length === 0) return 'Falta repetir tu contraseña.';
  return contrasena === confirmacion ? undefined : 'Las contraseñas no coinciden.';
}
