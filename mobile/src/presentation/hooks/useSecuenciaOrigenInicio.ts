// Archivo: mobile/src/presentation/hooks/useSecuenciaOrigenInicio.ts
/**
 * Responsabilidad: coordina la animación que confirma el origen elegido, sin abrir ni resaltar destino.
 * Controla sus temporizadores, cancelación y omisión por accesibilidad.
 */
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Animated } from 'react-native';

interface Props {
  reducirMovimiento: boolean | null;
  progresoConfirmacionOrigen: Animated.Value;
  progresoDestinoActivado: Animated.Value;
  animarConfirmacionOrigen: () => void;
  setOrigenConfirmadoAnimado: Dispatch<SetStateAction<boolean>>;
  setErrorUbicacion: Dispatch<SetStateAction<string | null>>;
  setLocalidadEditando: Dispatch<SetStateAction<'origen' | 'destino' | null>>;
}

const TIEMPOS = {
  resaltarOrigen: 250,
  confirmarOrigen: 300,
} as const;

export function useSecuenciaOrigenInicio({
  reducirMovimiento,
  progresoConfirmacionOrigen,
  progresoDestinoActivado,
  animarConfirmacionOrigen,
  setOrigenConfirmadoAnimado,
  setErrorUbicacion,
  setLocalidadEditando,
}: Props) {
  const temporizadoresRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const secuenciaOrigenRef = useRef(false);
  const [secuenciaOrigenActiva, setSecuenciaOrigenActiva] = useState(false);

  const limpiarTemporizadoresOrigen = useCallback(() => {
    temporizadoresRef.current.forEach(clearTimeout);
    temporizadoresRef.current = [];
  }, []);

  const saltarSecuenciaOrigen = useCallback(() => {
    if (!secuenciaOrigenRef.current) return;
    limpiarTemporizadoresOrigen();
    secuenciaOrigenRef.current = false;
    setSecuenciaOrigenActiva(false);
    progresoConfirmacionOrigen.setValue(1);
    setOrigenConfirmadoAnimado(true);
    setLocalidadEditando(null);
  }, [
    limpiarTemporizadoresOrigen,
    progresoConfirmacionOrigen,
    setOrigenConfirmadoAnimado,
    setLocalidadEditando,
  ]);

  const iniciarFlujoOrigen = useCallback(() => {
    limpiarTemporizadoresOrigen();
    setErrorUbicacion(null);
    setOrigenConfirmadoAnimado(true);
    progresoDestinoActivado.setValue(0);

    const movimientoReducido = reducirMovimiento !== false;
    progresoConfirmacionOrigen.setValue(movimientoReducido ? 1 : 0);

    if (movimientoReducido) {
      secuenciaOrigenRef.current = false;
      setSecuenciaOrigenActiva(false);
      setLocalidadEditando(null);
      return;
    }

    secuenciaOrigenRef.current = true;
    setSecuenciaOrigenActiva(true);
    temporizadoresRef.current.push(setTimeout(() => {
      setLocalidadEditando(null);
      animarConfirmacionOrigen();
      temporizadoresRef.current.push(setTimeout(() => {
        secuenciaOrigenRef.current = false;
        setSecuenciaOrigenActiva(false);
      }, TIEMPOS.confirmarOrigen));
    }, TIEMPOS.resaltarOrigen));
  }, [
    limpiarTemporizadoresOrigen,
    setErrorUbicacion,
    setOrigenConfirmadoAnimado,
    reducirMovimiento,
    progresoConfirmacionOrigen,
    progresoDestinoActivado,
    setLocalidadEditando,
    animarConfirmacionOrigen,
  ]);

  useEffect(() => {
    if (reducirMovimiento === true) saltarSecuenciaOrigen();
  }, [reducirMovimiento, saltarSecuenciaOrigen]);

  useEffect(() => () => limpiarTemporizadoresOrigen(), [limpiarTemporizadoresOrigen]);

  return {
    secuenciaOrigenRef,
    secuenciaOrigenActiva,
    setSecuenciaOrigenActiva,
    limpiarTemporizadoresOrigen,
    saltarSecuenciaOrigen,
    iniciarFlujoOrigen,
  };
}
