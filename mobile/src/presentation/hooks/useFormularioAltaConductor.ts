// Archivo: mobile/src/presentation/hooks/useFormularioAltaConductor.ts
/**
 * Mantiene el estado y la navegación local del trámite de habilitación.
 * No contiene datos del vehículo: la flota tiene su propio módulo.
 */
import { useCallback, useState } from 'react';

export function useFormularioAltaConductor() {
  const [panelAlta, setPanelAlta] = useState(false);
  const [pasoAlta, setPasoAlta] = useState<1 | 2>(1);
  const [errorAlta, setErrorAlta] = useState<string | null>(null);
  const [imagenLicencia, setImagenLicencia] = useState<string | null>(null);
  const [consentimientoAnalisisIA, setConsentimientoAnalisisIA] = useState(false);

  const preparar = useCallback(() => {
    setPasoAlta(1);
    setErrorAlta(null);
    setImagenLicencia(null);
    setConsentimientoAnalisisIA(false);
    setPanelAlta(true);
  }, []);

  const limpiarError = useCallback(() => setErrorAlta(null), []);
  const volverPaso = useCallback(() => {
    setErrorAlta(null);
    setPasoAlta(1);
  }, []);
  const cancelar = useCallback(() => {
    setPanelAlta(false);
    setErrorAlta(null);
    setImagenLicencia(null);
    setPasoAlta(1);
    setConsentimientoAnalisisIA(false);
  }, []);
  const avanzarAConfirmacion = useCallback(() => {
    setErrorAlta(null);
    setPasoAlta(2);
  }, []);
  const cerrar = useCallback(() => {
    setPanelAlta(false);
    setPasoAlta(1);
    setErrorAlta(null);
    setImagenLicencia(null);
  }, []);

  return {
    panelAlta,
    setPanelAlta,
    pasoAlta,
    setPasoAlta,
    errorAlta,
    setErrorAlta,
    limpiarError,
    imagenLicencia,
    setImagenLicencia,
    preparar,
    volverPaso,
    cancelar,
    cancelarAlta: cancelar,
    consentimientoAnalisisIA,
    setConsentimientoAnalisisIA,
    avanzarAConfirmacion,
    cerrar,
  };
}
