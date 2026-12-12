// Archivo: mobile/src/presentation/hooks/useServiciosAlmacenamiento.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptador estable para persistencia local de preferencias y datos de presentación. */
export function useServiciosAlmacenamiento() {
  return useMemo(() => ({
    leerDatoLocal: (clave: string) => container.storage.get(clave),
    guardarDatoLocal: (clave: string, valor: string) => container.storage.set(clave, valor),
    eliminarDatoLocal: (clave: string) => container.storage.remove(clave),
  }), []);
}
