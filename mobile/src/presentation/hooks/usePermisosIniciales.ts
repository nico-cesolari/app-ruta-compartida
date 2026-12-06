/**
 * Archivo: mobile/src/presentation/hooks/usePermisosIniciales.ts
 * Responsabilidad: Encapsula estado/efectos de «use permisos iniciales».
 * Diseño de sistemas: Custom Hook.
 * Principio SOLID: SRP: separar ciclo de vida de la vista.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import { useEffect } from 'react';
import { useServiciosPermisos } from './useServiciosPermisos';
import { registrarTokenPush } from '../utils/notificacionesPush';

export function usePermisosIniciales(activo: boolean) {
  const servicios = useServiciosPermisos();

  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    void (async () => {
      try {
        if ((await servicios.consultarUbicacion()) === 'pendiente') {
          await servicios.pedirUbicacion();
        }
        if (!vivo) return;
        if ((await servicios.consultarNotificaciones()) === 'pendiente') {
          await servicios.pedirNotificaciones();
        }
        if (!vivo) return;
        if ((await servicios.consultarNotificaciones()) === 'concedido') {
          await registrarTokenPush();
        }
      } catch (e) {
        if (__DEV__) console.warn('Permisos iniciales falló:', e);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [activo, servicios]);
}
