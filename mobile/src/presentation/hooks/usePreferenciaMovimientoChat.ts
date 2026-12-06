// Archivo: mobile/src/presentation/hooks/usePreferenciaMovimientoChat.ts
// ¿Para qué sirve? Mantiene sincronizada la preferencia de movimiento reducido del dispositivo.
// ¿Qué hace? Consulta el ajuste inicial y escucha sus cambios durante la vida de la pantalla.

import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Devuelve null mientras se consulta la preferencia y luego el valor del sistema. */
export function usePreferenciaMovimientoChat(): boolean | null {
  const [reducirMovimiento, setReducirMovimiento] = useState<boolean | null>(null);

  useEffect(() => {
    let vigente = true;
    const suscripcion = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReducirMovimiento,
    );

    AccessibilityInfo.isReduceMotionEnabled()
      .then(valor => {
        if (vigente) setReducirMovimiento(valor);
      })
      .catch(() => {
        if (vigente) setReducirMovimiento(false);
      });

    return () => {
      vigente = false;
      suscripcion.remove();
    };
  }, []);

  return reducirMovimiento;
}
