// Archivo: mobile/src/presentation/hooks/useSecuenciaOrigenInicio.ts
/**
 * Responsabilidad: coordina la secuencia animada entre elegir el origen y abrir destino.
 * Controla sus temporizadores, cancelación y omisión por accesibilidad.
 */
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Animated, Easing } from 'react-native';

interface Props {
  destinoSeleccionado: unknown;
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
  activarDestino: 200,
  esperaPanelDestino: 250,
  completarSecuencia: 1100,
} as const;

export function useSecuenciaOrigenInicio({
  destinoSeleccionado,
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

  const activarDestinoAhora = useCallback(() => {
    limpiarTemporizadoresOrigen();
    secuenciaOrigenRef.current = false;
    setSecuenciaOrigenActiva(false);
    setOrigenConfirmadoAnimado(true);
    progresoConfirmacionOrigen.setValue(1);
    progresoDestinoActivado.setValue(1);
    setLocalidadEditando('destino');
  }, [
    limpiarTemporizadoresOrigen,
    progresoConfirmacionOrigen,
    progresoDestinoActivado,
    setOrigenConfirmadoAnimado,
    setLocalidadEditando,
  ]);

  const saltarSecuenciaOrigen = useCallback(() => {
    if (!secuenciaOrigenRef.current) return;
    if (destinoSeleccionado) {
      limpiarTemporizadoresOrigen();
      secuenciaOrigenRef.current = false;
      setSecuenciaOrigenActiva(false);
      progresoConfirmacionOrigen.setValue(1);
      setOrigenConfirmadoAnimado(true);
      setLocalidadEditando(null);
      return;
    }
    activarDestinoAhora();
  }, [
    destinoSeleccionado,
    limpiarTemporizadoresOrigen,
    progresoConfirmacionOrigen,
    setOrigenConfirmadoAnimado,
    setLocalidadEditando,
    activarDestinoAhora,
  ]);

  const iniciarFlujoOrigen = useCallback(() => {
    limpiarTemporizadoresOrigen();
    setErrorUbicacion(null);
    setOrigenConfirmadoAnimado(true);

    const movimientoReducido = reducirMovimiento !== false;
    const hayDestinoElegido = Boolean(destinoSeleccionado);
    progresoConfirmacionOrigen.setValue(movimientoReducido ? 1 : 0);
    progresoDestinoActivado.setValue(movimientoReducido ? 1 : 0);

    if (movimientoReducido) {
      secuenciaOrigenRef.current = false;
      setSecuenciaOrigenActiva(false);
      setLocalidadEditando(hayDestinoElegido ? null : 'destino');
      return;
    }

    secuenciaOrigenRef.current = true;
    setSecuenciaOrigenActiva(true);
    temporizadoresRef.current.push(setTimeout(() => {
      setLocalidadEditando(null);
      animarConfirmacionOrigen();

      if (hayDestinoElegido) {
        temporizadoresRef.current.push(setTimeout(() => {
          secuenciaOrigenRef.current = false;
          setSecuenciaOrigenActiva(false);
        }, TIEMPOS.confirmarOrigen));
        return;
      }

      Animated.timing(progresoDestinoActivado, {
        toValue: 1,
        duration: TIEMPOS.activarDestino,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }, TIEMPOS.resaltarOrigen));

    if (!hayDestinoElegido) {
      const abrirDestinoEn = TIEMPOS.resaltarOrigen
        + TIEMPOS.activarDestino
        + TIEMPOS.esperaPanelDestino;
      temporizadoresRef.current.push(setTimeout(() => {
        setLocalidadEditando('destino');
      }, abrirDestinoEn));
      temporizadoresRef.current.push(setTimeout(() => {
        secuenciaOrigenRef.current = false;
        setSecuenciaOrigenActiva(false);
      }, TIEMPOS.completarSecuencia));
    }
  }, [
    limpiarTemporizadoresOrigen,
    setErrorUbicacion,
    setOrigenConfirmadoAnimado,
    reducirMovimiento,
    destinoSeleccionado,
    progresoConfirmacionOrigen,
    progresoDestinoActivado,
    setSecuenciaOrigenActiva,
    setLocalidadEditando,
    animarConfirmacionOrigen,
  ]);

  useEffect(() => {
    if (reducirMovimiento !== true || !secuenciaOrigenRef.current) return;
    if (destinoSeleccionado) {
      limpiarTemporizadoresOrigen();
      secuenciaOrigenRef.current = false;
      setSecuenciaOrigenActiva(false);
      progresoConfirmacionOrigen.setValue(1);
      setOrigenConfirmadoAnimado(true);
      setLocalidadEditando(null);
      return;
    }
    activarDestinoAhora();
  }, [
    reducirMovimiento,
    destinoSeleccionado,
    limpiarTemporizadoresOrigen,
    progresoConfirmacionOrigen,
    setOrigenConfirmadoAnimado,
    setLocalidadEditando,
    activarDestinoAhora,
  ]);

  useEffect(() => () => limpiarTemporizadoresOrigen(), [limpiarTemporizadoresOrigen]);

  return {
    secuenciaOrigenRef,
    secuenciaOrigenActiva,
    setSecuenciaOrigenActiva,
    limpiarTemporizadoresOrigen,
    activarDestinoAhora,
    saltarSecuenciaOrigen,
    iniciarFlujoOrigen,
  };
}
