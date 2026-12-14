// Archivo: mobile/src/core/utils/fechaNacimiento.ts
/**
 * Normaliza y valida fechas de nacimiento en la capa de presentación.
 * Mantiene un único criterio de edad para el registro y para pasajeros sin cuenta.
 */

export function formatearFechaNacimientoVisible(valor: string): string {
  const digitos = valor.replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 4) return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
}

export function fechaNacimientoVisibleAISO(valor: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor.trim());
  if (!match) return null;

  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const anio = Number(match[3]);
  const fecha = new Date(anio, mes - 1, dia);
  if (
    fecha.getFullYear() !== anio
    || fecha.getMonth() !== mes - 1
    || fecha.getDate() !== dia
    || fecha > new Date()
    || anio < 1900
  ) return null;

  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

export function calcularEdadDesdeISO(iso: string | null): number | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [anio, mes, dia] = iso.split('-').map(Number);
  const fecha = new Date(anio, mes - 1, dia);
  if (
    fecha.getFullYear() !== anio
    || fecha.getMonth() !== mes - 1
    || fecha.getDate() !== dia
    || fecha > new Date()
  ) return null;

  const hoy = new Date();
  let edad = hoy.getFullYear() - anio;
  if (hoy.getMonth() + 1 < mes || (hoy.getMonth() + 1 === mes && hoy.getDate() < dia)) edad -= 1;
  return edad >= 0 ? edad : null;
}

// Verifica que la persona tenga al menos 16 años cumplidos.
export function edadPermitidaParaUsarLaApp(iso: string | null): boolean {
  const edad = calcularEdadDesdeISO(iso);
  return edad !== null && edad >= 16;
}
