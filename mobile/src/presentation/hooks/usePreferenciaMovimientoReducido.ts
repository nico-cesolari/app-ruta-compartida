// Archivo: mobile/src/presentation/hooks/usePreferenciaMovimientoReducido.ts
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Lee y observa la preferencia de accesibilidad para reducir animaciones. */
export function usePreferenciaMovimientoReducido(): boolean | null {
  const [reducirMovimiento, setReducirMovimiento] = useState<boolean | null>(null);

  useEffect(() => {
    let vigente = true;
    let cambioRecibido = false;
    const suscripcion = AccessibilityInfo.addEventListener('reduceMotionChanged', valor => {
      cambioRecibido = true;
      if (vigente) setReducirMovimiento(valor);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(valor => {
      if (vigente && !cambioRecibido) setReducirMovimiento(valor);
    }).catch(() => {
      if (vigente) setReducirMovimiento(false);
    });

    return () => {
      vigente = false;
      suscripcion.remove();
    };
  }, []);

  return reducirMovimiento;
}
