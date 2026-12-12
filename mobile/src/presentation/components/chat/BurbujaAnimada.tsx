// Archivo: mobile/src/presentation/components/chat/BurbujaAnimada.tsx
import React, { useEffect, useState } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

interface BurbujaAnimadaProps {
  children: React.ReactNode;
  style: StyleProp<ViewStyle>;
  reducirMovimiento: boolean | null;
}

/** Entrada sutil y breve, sin depender de librerías externas de animación. */
export function BurbujaAnimada({ children, style, reducirMovimiento }: BurbujaAnimadaProps) {
  const [progreso] = useState(() => new Animated.Value(0));

  useEffect(() => () => progreso.stopAnimation(), [progreso]);

  useEffect(() => {
    if (reducirMovimiento === null) return;
    if (reducirMovimiento) {
      progreso.setValue(1);
      return;
    }
    const animacion = Animated.spring(progreso, {
      toValue: 1,
      speed: 22,
      bounciness: 2,
      useNativeDriver: true,
    });
    animacion.start();
    return () => animacion.stop();
  }, [progreso, reducirMovimiento]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progreso,
          transform: [
            { translateY: progreso.interpolate({ inputRange: [0, 1], outputRange: [3, 0] }) },
            { scale: progreso.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}


