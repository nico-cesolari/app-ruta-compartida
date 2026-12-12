// Archivo: mobile/src/presentation/utils/PresentacionFechaPerfil.ts
/**
 * Convierte fechas ISO del perfil a una etiqueta mensual legible sin desplazamientos de zona horaria.
 * Se limita al formato emitido por la API para evitar mostrar fechas ambiguas.
 */
export function presentarMesAnioPerfil(valor: string | null | undefined): string | null {
  if (typeof valor !== 'string') return null;
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(valor.trim());
  if (!coincidencia) return null;

  const anio = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const dia = Number(coincidencia[3]);
  if (anio < 1900 || anio > 9999 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;

  const fecha = new Date(0);
  fecha.setUTCFullYear(anio, mes - 1, dia);
  fecha.setUTCHours(0, 0, 0, 0);
  if (
    fecha.getUTCFullYear() !== anio
    || fecha.getUTCMonth() !== mes - 1
    || fecha.getUTCDate() !== dia
  ) return null;

  return new Intl.DateTimeFormat('es-AR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(fecha);
}
