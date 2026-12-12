// Archivo: mobile/src/presentation/utils/PagosPendientesLocal.ts
/** Lista local de envíos cuyo pago necesita conciliación con el servidor. */

const MAX_PAGOS_PENDIENTES = 20;
const MAX_LONGITUD_ID = 120;

function idValido(valor: unknown): valor is string {
  return typeof valor === 'string'
    && valor.trim().length > 0
    && valor.trim().length <= MAX_LONGITUD_ID;
}

export function leerPagosPendientes(contenido: string | null): string[] {
  if (!contenido) return [];
  try {
    const valor: unknown = JSON.parse(contenido);
    if (!Array.isArray(valor)) return idValido(valor) ? [valor.trim()] : [];
    return Array.from(new Set(valor.filter(idValido).map(id => id.trim())))
      .slice(-MAX_PAGOS_PENDIENTES);
  } catch {
    // Compatibilidad con la primera versión, que guardaba un único ID sin JSON.
    return idValido(contenido) ? [contenido.trim()] : [];
  }
}

export function agregarPagoPendiente(ids: string[], id: string): string[] {
  if (!idValido(id)) return ids.slice(-MAX_PAGOS_PENDIENTES);
  return Array.from(new Set([...ids, id.trim()])).slice(-MAX_PAGOS_PENDIENTES);
}

export function quitarPagoPendiente(ids: string[], id: string): string[] {
  return ids.filter(actual => actual !== id);
}
