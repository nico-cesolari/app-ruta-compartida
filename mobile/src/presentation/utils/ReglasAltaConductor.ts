// Archivo: mobile/src/presentation/utils/ReglasAltaConductor.ts
/**
 * Reglas puras para habilitar el rol de conductor.
 * La habilitación depende de la licencia; los vehículos se gestionan aparte.
 */
import type { EstadoLicenciaDto, RolViajes } from '../../data/datasources/ViajesApi';

function fechaLocalActual(): string {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

export type EstadoLicenciaPresentacion = EstadoLicenciaDto['estado'];

export function obtenerEstadoLicenciaPresentacion(
  licencia: EstadoLicenciaDto | null,
  fechaActual = fechaLocalActual(),
): EstadoLicenciaPresentacion | null {
  if (!licencia) return null;
  if (licencia.estado === 'validada' && (!licencia.vencimiento || licencia.vencimiento < fechaActual)) {
    return 'vencida';
  }
  return licencia.estado;
}

export function licenciaVigente(
  licencia: EstadoLicenciaDto | null,
  fechaActual = fechaLocalActual(),
): boolean {
  // El backend vuelve a aplicar la misma regla antes de guardar el rol.
  // RN-003: La habilitación exige licencia validada, con titular y vencimiento vigente. Validación de UX; el backend vuelve a validar esta regla.
  return Boolean(
    licencia?.estado === 'validada'
    && licencia.nombre_completo
    && licencia.vencimiento
    && licencia.vencimiento >= fechaActual,
  );
}

export function crearRolesConductor(roles: RolViajes[]): RolViajes[] {
  return [
    ...new Set<RolViajes>([
      ...roles,
      'pasajero',
      'conductor',
    ]),
  ];
}
