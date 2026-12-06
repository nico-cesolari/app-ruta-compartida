// Archivo: mobile/src/modules/pagos/domain/validarTarjeta.ts
// ¿Para qué sirve? Proporciona ayuda visual para analizar y presentar los datos de una tarjeta.
// ¿Qué hace? Detecta errores de tipeo con Luhn, identifica la marca y formatea el número; no autoriza pagos ni reemplaza validaciones del backend.

export interface AnalisisTarjeta {
  valida: boolean;
  ultimos4: string;
  marca: string;
}

/** Algoritmo de Luhn para detectar números mal tipeados. */
function luhn(digitos: string): boolean {
  let suma = 0;
  let doble = false;
  for (let i = digitos.length - 1; i >= 0; i--) {
    let n = Number(digitos[i]);
    if (doble) {
      n *= 2;
      if (n > 9) {
        n -= 9;
      }
    }
    suma += n;
    doble = !doble;
  }
  return suma % 10 === 0;
}

/** Identifica la marca probable a partir del prefijo del número ingresado. */
function detectarMarca(d: string): string {
  if (/^4/.test(d)) {
    return 'Visa';
  }
  if (/^(5[1-5]|2(2[2-9][1-9]|2[3-9]|[3-6]|7[01]|720))/.test(d)) {
    return 'Mastercard';
  }
  if (/^3[47]/.test(d)) {
    return 'Amex';
  }
  return 'Tarjeta';
}

/** Analiza el número ingresado para mostrar una validación inmediata en el formulario. */
export function analizarTarjeta(numero: string): AnalisisTarjeta {
  const d = numero.replace(/\D/g, '');
  return {
    valida: d.length >= 13 && d.length <= 19 && luhn(d),
    ultimos4: d.slice(-4),
    marca: detectarMarca(d),
  };
}

/** Agrupa los dígitos en bloques legibles mientras la persona escribe. */
export function formatearNumeroTarjeta(numero: string): string {
  return numero
    .replace(/\D/g, '')
    .slice(0, 19)
    .replace(/(.{4})/g, '$1 ')
    .trim();
}
