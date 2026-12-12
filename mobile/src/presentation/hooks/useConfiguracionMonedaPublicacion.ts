// Archivo: mobile/src/presentation/hooks/useConfiguracionMonedaPublicacion.ts
import { useEffect, useState } from 'react';
import type { ConfiguracionMonedaDto } from '../../data/datasources/ConfiguracionMonedaApi';
import { obtenerAdaptadorMoneda } from '../../core/utils/moneda';

export interface ConfiguracionMonedaPublicacion extends ConfiguracionMonedaDto {
  incrementoPrecio: number;
}

interface EstadoConfiguracionMoneda {
  configuracion: ConfiguracionMonedaPublicacion | null;
  cargando: boolean;
  error: string | null;
}

/** Lee la moneda activa y solo habilita la publicación si existe un adapter móvil compatible. */
export function useConfiguracionMonedaPublicacion(
  obtenerConfiguracion: () => Promise<ConfiguracionMonedaDto>,
) {
  const [estado, setEstado] = useState<EstadoConfiguracionMoneda>({
    configuracion: null,
    cargando: true,
    error: null,
  });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let vigente = true;
    setEstado({ configuracion: null, cargando: true, error: null });

    Promise.resolve()
      .then(obtenerConfiguracion)
      .then(respuesta => {
        const codigo = String(respuesta?.codigo ?? '').trim().toUpperCase();
        const nombre = String(respuesta?.nombre ?? '').trim();
        const simbolo = String(respuesta?.simbolo ?? '').trim();
        const decimales = respuesta?.decimales;

        if (
          !/^[A-Z]{3}$/.test(codigo)
          || !nombre
          || !simbolo
          || !Number.isInteger(decimales)
          || decimales < 0
          || decimales > 4
        ) {
          throw new Error('Configuración monetaria inválida.');
        }

        const adaptador = obtenerAdaptadorMoneda(codigo);
        if (
          adaptador.codigo !== codigo
          || adaptador.decimales !== decimales
          || (adaptador.simbolo && adaptador.simbolo !== simbolo)
        ) {
          throw new Error('No existe un adapter móvil compatible con la moneda activa.');
        }

        const incrementoPrecio = adaptador.incrementoSugerido ?? 1;
        if (!Number.isFinite(incrementoPrecio) || incrementoPrecio <= 0) {
          throw new Error('El adapter no define un incremento de precio válido.');
        }

        if (vigente) {
          setEstado({
            configuracion: { codigo, nombre, simbolo, decimales, incrementoPrecio },
            cargando: false,
            error: null,
          });
        }
      })
      .catch(() => {
        if (vigente) {
          setEstado({
            configuracion: null,
            cargando: false,
            error: 'No pudimos validar la moneda habilitada por el servidor. Reintentá la consulta antes de publicar.',
          });
        }
      });

    return () => { vigente = false; };
  }, [obtenerConfiguracion, revision]);

  return {
    ...estado,
    reintentar: () => setRevision(actual => actual + 1),
  };
}
