// Archivo: mobile/src/presentation/components/PanelInferiorAnimado.tsx
/**
 * Animación reutilizable para hojas inferiores.
 * El Modal padre debe usar animationType="none" para que el fondo quede estático;
 * solo este contenedor se desplaza desde abajo al mostrarse.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { ManijaPanelInferior } from './ManijaPanelInferior';
import {
  Animated,
  Easing,
  PanResponder,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

interface Props {
  visible: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Distancia inicial por debajo de la posición final. */
  distancia?: number;
  duracion?: number;
  reducirMovimiento?: boolean;
  accessibilityViewIsModal?: boolean;
  panHandlers?: ReturnType<typeof PanResponder.create>['panHandlers'];
  handlePanHandlers?: ReturnType<typeof PanResponder.create>['panHandlers'];
  mostrarHandle?: boolean;
  onEntradaCompleta?: () => void;
}

export function PanelInferiorAnimado({
  visible,
  children,
  style,
  distancia: distanciaSolicitada,
  duracion = 260,
  reducirMovimiento = false,
  accessibilityViewIsModal,
  panHandlers,
  handlePanHandlers,
  mostrarHandle = true,
  onEntradaCompleta,
}: Props) {
  const { height: altoVentana } = useWindowDimensions();
  const distancia = distanciaSolicitada ?? altoVentana;

  // Conserva las transformaciones aportadas por cada hoja (por ejemplo, elevarla sobre el teclado).
  const transformacionesPersonalizadas = StyleSheet.flatten(style)?.transform ?? [];
  const progreso = useMemo(() => new Animated.Value(1), []);
  const onEntradaCompletaRef = useRef(onEntradaCompleta);
  onEntradaCompletaRef.current = onEntradaCompleta;

  useEffect(() => {
    progreso.stopAnimation();

    if (!visible || reducirMovimiento) {
      progreso.setValue(visible ? 0 : 1);
      if (visible) onEntradaCompletaRef.current?.();
      return;
    }

    progreso.setValue(1);

    const entrada = Animated.timing(progreso, {
      toValue: 0,
      duration: duracion,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });

    entrada.start(({ finished }) => {
      if (finished) onEntradaCompletaRef.current?.();
    });

    return () => entrada.stop();
  }, [visible, reducirMovimiento, duracion, progreso]);

  const estiloAnimado = {
    transform: [
      ...transformacionesPersonalizadas,
      {
        translateY: progreso.interpolate({
          inputRange: [0, 1],
          outputRange: [0, distancia],
          extrapolate: 'clamp',
        }),
      },
    ],
  } as unknown as Animated.WithAnimatedValue<ViewStyle>;

  return (
    <Animated.View
      {...panHandlers}
      accessibilityViewIsModal={accessibilityViewIsModal}
      style={[style, estiloAnimado]}
    >
    {mostrarHandle ? (
      <ManijaPanelInferior panHandlers={handlePanHandlers} />
    ) : null}

      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
});