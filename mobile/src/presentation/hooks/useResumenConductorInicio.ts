// Archivo: mobile/src/presentation/hooks/useResumenConductorInicio.ts
import { useCallback, useEffect, useState } from 'react';
import type { ResumenConductor } from '../../modules/viajes';

interface OpcionesResumenConductor {
  esConductor: boolean;
  activaPantalla: boolean;
  obtenerResumen: () => Promise<ResumenConductor>;
}

/** Carga y reintenta el resumen del conductor sin acoplarlo al formulario de búsqueda. */
export function useResumenConductorInicio({
  esConductor,
  activaPantalla,
  obtenerResumen,
}: OpcionesResumenConductor) {
  const [resumenConductor, setResumenConductor] = useState<ResumenConductor | null>(null);
  const [errorResumenConductor, setErrorResumenConductor] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!esConductor || !activaPantalla) return;
    let vigente = true;
    obtenerResumen()
      .then(resumen => {
        if (vigente) {
          setResumenConductor(resumen);
          setErrorResumenConductor(null);
        }
      })
      .catch(error => {
        if (vigente) {
          setErrorResumenConductor(error instanceof Error
            ? error.message
            : 'No pudimos actualizar el resumen de tus viajes.');
        }
      });
    return () => { vigente = false; };
  }, [esConductor, activaPantalla, revision, obtenerResumen]);

  const reintentarResumen = useCallback(() => setRevision(actual => actual + 1), []);
  const cargandoResumenConductor = esConductor && activaPantalla
    && !resumenConductor && !errorResumenConductor;

  return { resumenConductor, errorResumenConductor, cargandoResumenConductor, reintentarResumen };
}
