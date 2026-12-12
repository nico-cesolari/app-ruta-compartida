// Archivo: mobile/src/presentation/hooks/useServiciosPermisos.ts
import { useMemo } from 'react';
import { container } from '../../di/container';
import { useServiciosAlmacenamiento } from './useServiciosAlmacenamiento';

/** Adaptador de permisos del dispositivo y persistencia del onboarding. */
export function useServiciosPermisos() {
  const almacenamiento = useServiciosAlmacenamiento();
  return useMemo(() => ({
    consultarUbicacion: () => container.permisos.ubicacion(),
    pedirUbicacion: () => container.permisos.pedirUbicacion(),
    consultarNotificaciones: () => container.permisos.notificaciones(),
    pedirNotificaciones: () => container.permisos.pedirNotificaciones(),
    leerDatoLocal: almacenamiento.leerDatoLocal,
    guardarDatoLocal: almacenamiento.guardarDatoLocal,
  }), [almacenamiento]);
}
