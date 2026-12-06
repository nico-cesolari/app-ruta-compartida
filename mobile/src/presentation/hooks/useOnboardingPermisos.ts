/**
 * Archivo: mobile/src/presentation/hooks/useOnboardingPermisos.ts
 * Responsabilidad: Encapsula estado/efectos de «use onboarding permisos».
 * Diseño de sistemas: Custom Hook.
 * Principio SOLID: SRP: separar ciclo de vida de la vista.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
// Orquesta los paneles posteriores al login: ubicación → notificaciones.
// Solo muestra un panel si el permiso todavía no fue preguntado, y una vez
// completado el recorrido no vuelve a aparecer.
import { useCallback, useEffect, useState } from 'react';
import { useServiciosPermisos } from './useServiciosPermisos';

export type PasoOnboarding =
  | 'cargando'
  | 'ubicacion'
  | 'notificaciones'
  | 'listo';

const CLAVE_VISTO = 'onboarding_permisos_visto';
type ServiciosPermisosOnboarding = ReturnType<typeof useServiciosPermisos>;

async function calcular(
  desde: 'ubicacion' | 'notificaciones',
  servicios: ServiciosPermisosOnboarding,
): Promise<PasoOnboarding> {
  let paso: PasoOnboarding = 'listo';
  if (
    desde === 'ubicacion'
    && (await servicios.consultarUbicacion()) === 'pendiente'
  ) {
    paso = 'ubicacion';
  } else if ((await servicios.consultarNotificaciones()) === 'pendiente') {
    paso = 'notificaciones';
  }
  if (paso === 'listo') {
    await servicios.guardarDatoLocal(CLAVE_VISTO, '1');
  }
  return paso;
}

/** @param activo true cuando ya hay un usuario logueado. */
export function useOnboardingPermisos(activo: boolean) {
  const servicios = useServiciosPermisos();
  const [paso, setPaso] = useState<PasoOnboarding>('cargando');
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    if (!activo) {
      // El cambio de sesión invalida el paso anterior del onboarding.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPaso('cargando');
      return;
    }
    let vivo = true;
    void (async () => {
      const visto = await servicios.leerDatoLocal(CLAVE_VISTO);
      const siguiente = visto ? 'listo' : await calcular('ubicacion', servicios);
      if (vivo) setPaso(siguiente);
    })();
    return () => {
      vivo = false;
    };
  }, [activo, servicios]);

  const activarUbicacion = useCallback(async () => {
    setProcesando(true);
    try {
      await servicios.pedirUbicacion();
      setPaso(await calcular('notificaciones', servicios));
    } finally {
      setProcesando(false);
    }
  }, [servicios]);

  const activarNotificaciones = useCallback(async () => {
    setProcesando(true);
    try {
      await servicios.pedirNotificaciones();
      setPaso(await calcular('notificaciones', servicios));
    } finally {
      setProcesando(false);
    }
  }, [servicios]);

  /** "Ahora no": salta el panel actual. */
  const omitir = useCallback(async () => {
    if (paso === 'ubicacion') {
      setPaso(await calcular('notificaciones', servicios));
    } else {
      await servicios.guardarDatoLocal(CLAVE_VISTO, '1');
      setPaso('listo');
    }
  }, [paso, servicios]);

  return { paso, procesando, activarUbicacion, activarNotificaciones, omitir };
}
