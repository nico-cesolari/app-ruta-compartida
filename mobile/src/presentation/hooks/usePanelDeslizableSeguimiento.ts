// Archivo: mobile/src/presentation/hooks/usePanelDeslizableSeguimiento.ts
/**
 * Controla la expansión, el gesto vertical y la animación de la hoja inferior.
 * No conoce el contenido del panel ni las reglas del viaje.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder } from 'react-native';

const ALTURA_CERRADA = 205;
const UMBRAL_MOVIMIENTO = 6;
const UMBRAL_EXPANSION = 45;

export function usePanelDeslizableSeguimiento(reducirMovimiento: boolean) {
  const [expandido, setExpandido] = useState(false);
  const [desplazamiento] = useState(() => new Animated.Value(ALTURA_CERRADA));
  const desplazamientoActual = useRef(ALTURA_CERRADA);
  const inicioGesto = useRef(ALTURA_CERRADA);

  useEffect(() => () => desplazamiento.stopAnimation(), [desplazamiento]);

  const mover = useCallback((expandir: boolean) => {
    setExpandido(expandir);
    const destino = expandir ? 0 : ALTURA_CERRADA;
    desplazamientoActual.current = destino;
    if (reducirMovimiento) {
      desplazamiento.setValue(destino);
      return;
    }
    Animated.spring(desplazamiento, {
      toValue: destino,
      damping: 26,
      stiffness: 240,
      useNativeDriver: true,
    }).start();
  }, [desplazamiento, reducirMovimiento]);

  const alternar = useCallback(() => mover(!expandido), [expandido, mover]);

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_evento, gesto) =>
      Math.abs(gesto.dy) > UMBRAL_MOVIMIENTO
      && Math.abs(gesto.dy) > Math.abs(gesto.dx),
    onPanResponderGrant: () => {
      inicioGesto.current = desplazamientoActual.current;
    },
    onPanResponderMove: (_evento, gesto) => {
      const valor = Math.max(
        0,
        Math.min(ALTURA_CERRADA, inicioGesto.current + gesto.dy),
      );
      desplazamientoActual.current = valor;
      desplazamiento.setValue(valor);
    },
    onPanResponderRelease: (_evento, gesto) => {
      const expandir = gesto.dy < -UMBRAL_EXPANSION
        || (Math.abs(gesto.dy) < UMBRAL_EXPANSION && inicioGesto.current < 100);
      mover(expandir);
    },
    onPanResponderTerminate: () => mover(inicioGesto.current < 100),
  }), [desplazamiento, mover]);

  return {
    expandido,
    desplazamiento,
    panResponder,
    alternar,
  };
}
