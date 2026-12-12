// Archivo: mobile/src/presentation/services/ResolverActualizacionAplicacion.ts
import { compararVersiones } from '../../core/utils/versiones';
import type { InfoActualizacion } from '../navigation/TiposNavegacion';

export interface DatosVersionAplicacion {
  version_actual?: string;
  version_minima?: string;
  url_actualizacion?: string;
}

/** Valida versión, obligatoriedad y URL para decidir si se muestra una actualización. */
export function resolverActualizacionAplicacion(
  versionInstalada: string,
  datos: DatosVersionAplicacion,
): InfoActualizacion | null {
  const versionDisponible = typeof datos.version_actual === 'string'
    ? datos.version_actual
    : versionInstalada;
  const versionMinima = typeof datos.version_minima === 'string'
    ? datos.version_minima
    : '1.0.0';
  const urlActualizacion = typeof datos.url_actualizacion === 'string'
    ? datos.url_actualizacion.trim()
    : '';
  if (!/^https:\/\//i.test(urlActualizacion)) return null;

  const obligatoria = compararVersiones(versionInstalada, versionMinima) < 0;
  const disponible = compararVersiones(versionInstalada, versionDisponible) < 0;
  if (!obligatoria && !disponible) return null;

  return {
    versionActual: versionInstalada,
    versionDisponible,
    urlActualizacion,
    obligatoria,
  };
}
