// Archivo: mobile/src/presentation/hooks/useServiciosEditarPerfil.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptadores de permisos, selección de imagen y actualización del perfil. */
export function useServiciosEditarPerfil() {
  return useMemo(() => ({
    consultarPermisoGaleria: () => container.permisos.galeria(),
    pedirPermisoGaleria: () => container.permisos.pedirGaleria(),
    elegirFoto: () => container.fotos.elegirFoto(),
    actualizarPerfil: (datos: Parameters<typeof container.updateProfile.ejecutar>[0]) =>
      container.updateProfile.ejecutar(datos),
  }), []);
}
