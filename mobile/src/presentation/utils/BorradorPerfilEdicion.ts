// Archivo: mobile/src/presentation/utils/BorradorPerfilEdicion.ts
/** Validación y serialización segura de borradores locales del perfil. */

export interface CamposPerfilBorrador {
  nombre: string;
  telefono: string;
  ciudad: string;
  bio: string;
  fechaNacimientoTexto: string;
}

export interface BorradorPerfilEdicion extends CamposPerfilBorrador {
  version: 1;
  usuarioId: string;
  actualizadoEn: number;
}

const VIGENCIA_MS = 30 * 24 * 60 * 60 * 1000;

function longitudValida(valor: unknown, maximo: number): valor is string {
  return typeof valor === 'string' && Array.from(valor).length <= maximo;
}

function camposValidos(valor: unknown): valor is CamposPerfilBorrador {
  if (!valor || typeof valor !== 'object') return false;
  const campos = valor as Record<string, unknown>;
  return (
    longitudValida(campos.nombre, 80)
    && longitudValida(campos.telefono, 30)
    && longitudValida(campos.ciudad, 80)
    && longitudValida(campos.bio, 300)
    && longitudValida(campos.fechaNacimientoTexto, 10)
  );
}

export function serializarBorradorPerfilEdicion(
  usuarioId: string,
  campos: CamposPerfilBorrador,
  actualizadoEn: number = Date.now(),
): string | null {
  if (!usuarioId.trim() || !camposValidos(campos) || !Number.isFinite(actualizadoEn)) {
    return null;
  }
  const borrador: BorradorPerfilEdicion = {
    version: 1,
    usuarioId,
    actualizadoEn,
    ...campos,
  };
  return JSON.stringify(borrador);
}

/** Descarta JSON corrupto, de otra cuenta, vencido o fuera de los límites actuales. */
export function leerBorradorPerfilEdicion(
  contenido: string | null,
  usuarioId: string,
  ahora: number = Date.now(),
): BorradorPerfilEdicion | null {
  if (!contenido || !usuarioId.trim()) return null;
  try {
    const valor: unknown = JSON.parse(contenido);
    if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return null;
    const borrador = valor as Record<string, unknown>;
    const actualizadoEn = borrador.actualizadoEn;
    if (
      borrador.version !== 1
      || borrador.usuarioId !== usuarioId
      || typeof actualizadoEn !== 'number'
      || !Number.isFinite(actualizadoEn)
      || actualizadoEn > ahora + 5 * 60 * 1000
      || ahora - actualizadoEn > VIGENCIA_MS
      || !camposValidos(borrador)
    ) return null;
    return borrador as unknown as BorradorPerfilEdicion;
  } catch {
    return null;
  }
}

function normalizarEspacios(valor: string): string {
  return valor.trim().replace(/\s+/g, ' ');
}

export function sonCamposPerfilBorradorIguales(
  original: CamposPerfilBorrador,
  actual: CamposPerfilBorrador,
): boolean {
  return (
    normalizarEspacios(original.nombre) === normalizarEspacios(actual.nombre)
    && normalizarEspacios(original.telefono) === normalizarEspacios(actual.telefono)
    && normalizarEspacios(original.ciudad) === normalizarEspacios(actual.ciudad)
    && original.bio.trim() === actual.bio.trim()
    && original.fechaNacimientoTexto.trim() === actual.fechaNacimientoTexto.trim()
  );
}
