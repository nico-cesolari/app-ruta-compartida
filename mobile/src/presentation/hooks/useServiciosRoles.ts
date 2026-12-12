// Archivo: mobile/src/presentation/hooks/useServiciosRoles.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptadores de roles, habilitación de conductor y documentos. */
export function useServiciosRoles() {
  return useMemo(() => ({
    obtenerRoles: () => container.viajesApi.obtenerRoles(),
    obtenerLicencia: () => container.viajesApi.obtenerLicenciaConducir(),
    guardarRoles: (roles: Parameters<typeof container.viajesApi.guardarRoles>[0]) =>
      container.viajesApi.guardarRoles(roles),
    elegirDocumento: () => container.fotos.elegirDocumento(),
    validarLicencia: (imagen: string, consentimientoAnalisisIA: boolean) =>
      container.viajesApi.validarLicenciaConducir(imagen, consentimientoAnalisisIA),
  }), []);
}
