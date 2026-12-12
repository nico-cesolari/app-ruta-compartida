// Archivo: mobile/src/presentation/hooks/useActualizacionAplicacion.ts
import { useEffect, useState } from 'react';
import Constants from 'expo-constants';
import { AppConfig } from '../../core/config/AppConfig';
import type { InfoActualizacion } from '../navigation/TiposNavegacion';
import { resolverActualizacionAplicacion } from '../services/ResolverActualizacionAplicacion';

/** Consulta de forma tolerante la versión disponible para esta instalación. */
export function useActualizacionAplicacion(conectado: boolean, restaurando: boolean) {
  const [actualizacion, setActualizacion] = useState<InfoActualizacion | null>(null);
  const [revisada, setRevisada] = useState(false);

  useEffect(() => {
    if (!conectado || restaurando || revisada) return;
    let vigente = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);

    void (async () => {
      try {
        const respuesta = await fetch(`${AppConfig.apiBaseUrl}/app-version`, {
          signal: controller.signal,
        });
        if (!respuesta.ok) throw new Error('No se pudo consultar la versión disponible.');

        const datos = await respuesta.json() as {
          version_actual?: string;
          version_minima?: string;
          url_actualizacion?: string;
        };
        const versionInstalada = Constants.expoConfig?.version ?? '1.0.0';
        const resultado = resolverActualizacionAplicacion(versionInstalada, datos);
        if (vigente && resultado) setActualizacion(resultado);
      } catch {
        // Una caída del servicio de versiones no debe impedir el acceso a la app.
      } finally {
        clearTimeout(timeout);
        if (vigente) setRevisada(true);
      }
    })();

    return () => {
      vigente = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [conectado, restaurando, revisada]);

  return { actualizacion, revisada };
}
