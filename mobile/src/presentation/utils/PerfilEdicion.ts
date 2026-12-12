// Archivo: mobile/src/presentation/utils/PerfilEdicion.ts
/** Compara el borrador del perfil con los datos guardados para evitar pérdidas accidentales. */

/** Normaliza espacios del nombre sin quitar tildes, diéresis ni caracteres Unicode. */
export function normalizarNombrePersona(nombre: string): string {
  return nombre.normalize('NFC').trim().replace(/\s+/g, ' ');
}

export interface DatosPerfilEdicion {
  nombre: string;
  telefono: string;
  ciudad: string;
  bio: string;
  fechaNacimiento: string;
  foto: string;
}

function normalizarEspacios(valor: string): string {
  return valor.trim().replace(/\s+/g, ' ');
}

export function tieneCambiosPerfilSinGuardar(
  original: DatosPerfilEdicion,
  actual: DatosPerfilEdicion,
): boolean {
  return (
    normalizarEspacios(original.nombre) !== normalizarEspacios(actual.nombre)
    || normalizarEspacios(original.telefono) !== normalizarEspacios(actual.telefono)
    || normalizarEspacios(original.ciudad) !== normalizarEspacios(actual.ciudad)
    || original.bio.trim() !== actual.bio.trim()
    || original.fechaNacimiento.trim() !== actual.fechaNacimiento.trim()
    || original.foto !== actual.foto
  );
}
