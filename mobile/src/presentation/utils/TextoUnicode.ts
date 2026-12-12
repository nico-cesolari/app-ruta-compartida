// Archivo: mobile/src/presentation/utils/TextoUnicode.ts
/**
 * Operaciones de texto basadas en puntos de código Unicode.
 * Evitan contar un emoji sencillo como dos caracteres UTF-16
 * y nunca cortan una pareja sustituta por la mitad.
 */
export function contarCaracteresUnicode(texto: string): number {
  return Array.from(texto).length;
}

/** Limita texto sin dejar un surrogate aislado al final de la cadena. */
export function limitarCaracteresUnicode(texto: string, limite: number): string {
  const limiteSeguro = Number.isFinite(limite)
    ? Math.max(0, Math.floor(limite))
    : 0;
  return Array.from(texto).slice(0, limiteSeguro).join('');
}

/**
 * Cuenta letras y números Unicode, no símbolos decorativos.
 * Sirve para que un campo obligatorio no se valide con solo emojis
 * o signos, sin impedir que se combinen con texto normal.
 */
export function contarCaracteresAlfanumericosUnicode(texto: string): number {
  const alfanumerico = /[\p{L}\p{N}]/u;
  return Array.from(texto).reduce(
    (total, caracter) => total + (alfanumerico.test(caracter) ? 1 : 0),
    0,
  );
}
