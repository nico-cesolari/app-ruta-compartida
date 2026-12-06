/**
 * Archivo: mobile/src/core/utils/textoOculto.ts
 * Responsabilidad: Abstrae capacidad transversal («texto oculto»).
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: esconder SDK concretos detrás de contratos.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
// Utilidades puras para enmascarar texto (contraseñas) mostrando temporalmente
// el último carácter escrito. Sin dependencias de React: fáciles de testear.

export const CARACTER_MASCARA = '•';

/** Devuelve el texto como puntos; `indiceVisible` deja ese carácter a la vista. */
export function enmascarar(
  valor: string,
  indiceVisible: number | null = null,
): string {
  let salida = '';
  for (let i = 0; i < valor.length; i++) {
    salida += i === indiceVisible ? valor[i] : CARACTER_MASCARA;
  }
  return salida;
}

export interface CambioOculto {
  /** Valor real (sin enmascarar) después del cambio. */
  valor: string;
  /** Posición del carácter recién escrito si fue uno solo; null si no. */
  indiceInsertado: number | null;
}

/**
 * Traduce lo que el usuario hizo sobre el texto ENMASCARADO (escribir, borrar,
 * pegar) a un cambio sobre el valor REAL. Compara prefijo y sufijo comunes
 * entre el texto mostrado antes y el nuevo para saber qué se insertó/quitó.
 */
export function aplicarCambioOculto(
  valorActual: string,
  mostradoAntes: string,
  mostradoNuevo: string,
): CambioOculto {
  const maxComun = Math.min(mostradoAntes.length, mostradoNuevo.length);

  let prefijo = 0;
  while (
    prefijo < maxComun &&
    mostradoAntes[prefijo] === mostradoNuevo[prefijo]
  ) {
    prefijo++;
  }

  let sufijo = 0;
  while (
    sufijo < maxComun - prefijo &&
    mostradoAntes[mostradoAntes.length - 1 - sufijo] ===
      mostradoNuevo[mostradoNuevo.length - 1 - sufijo]
  ) {
    sufijo++;
  }

  const insertado = mostradoNuevo.slice(
    prefijo,
    mostradoNuevo.length - sufijo,
  );
  const valor =
    valorActual.slice(0, prefijo) +
    insertado +
    valorActual.slice(valorActual.length - sufijo);

  return {
    valor,
    indiceInsertado: insertado.length === 1 ? prefijo : null,
  };
}
