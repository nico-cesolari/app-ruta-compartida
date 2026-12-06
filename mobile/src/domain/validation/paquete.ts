// Archivo: mobile/src/domain/validation/paquete.ts
// ¿Para qué sirve? Proporciona validaciones inmediatas para el formulario de envío de paquetes.
// ¿Qué hace? Comprueba campos visibles y aplica el límite informado por el backend solo como ayuda de UX.

export interface DatosPaqueteForm {
  descripcion: string;
  pesoKg: string;
  destinatario: string;
  telefono: string;
}

export type ErroresPaquete = Partial<Record<keyof DatosPaqueteForm, string>>;

/** Convierte "2,5" o "2.5" en número; NaN si no es válido. */
export function parsearPeso(texto: string): number {
  return Number(texto.trim().replace(',', '.'));
}

/** Devuelve un mapa campo → mensaje. Vacío si todo está bien. */
export function validarPaquete(
  d: DatosPaqueteForm,
  pesoMaximoKg: number | null = null,
): ErroresPaquete {
  const e: ErroresPaquete = {};
  if (d.descripcion.trim().length < 3) {
    e.descripcion = 'Contanos qué vas a enviar.';
  }
  const peso = parsearPeso(d.pesoKg);
  if (!Number.isFinite(peso) || peso <= 0) {
    e.pesoKg = 'Ingresá un peso válido.';
  } else if (pesoMaximoKg !== null && peso > pesoMaximoKg) {
    e.pesoKg = `El peso máximo permitido es de ${pesoMaximoKg} kg.`;
  }
  if (d.destinatario.trim().length < 2) {
    e.destinatario = 'Ingresá el nombre de quien recibe.';
  }
  if (d.telefono.replace(/\D/g, '').length < 6) {
    e.telefono = 'Ingresá un teléfono válido.';
  }
  return e;
}
