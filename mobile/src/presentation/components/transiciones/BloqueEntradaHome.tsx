// Archivo: mobile/src/presentation/components/transiciones/BloqueEntradaHome.tsx
// Para qué sirve: anima los bloques principales del Home.
// Qué hace: muestra cada bloque con opacidad y desplazamiento vertical.

import React, { ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, ViewStyle } from 'react-native';

import { TRANSICION_CORTINA as CONFIG } from
  '../../animations/transicionCortina.config';

interface Props {
  children: ReactNode;
  inicioEntrada: number | null;
  orden: number;
  style?: ViewStyle;
}

export function BloqueEntradaHome({
  children,
  inicioEntrada,
  orden,
  style,
}: Props) {
  const progreso = useRef(new Animated.Value(1)).current;
  const inicioAnteriorRef = useRef(inicioEntrada);

  // Ejecuta la animación cuando comienza una nueva entrada al Home.
  useEffect(() => {
    if (inicioEntrada === null) {
        inicioAnteriorRef.current = null;
        progreso.setValue(1);
        return;
    }

    // Solo anima cuando recibe la señal inicial, no al montar tarjetas posteriores.
    if (inicioAnteriorRef.current === inicioEntrada) return;

    inicioAnteriorRef.current = inicioEntrada;
    progreso.setValue(0);

    const duracion =
        orden === 0
        ? CONFIG.duracionEncabezado
        : CONFIG.duracionBloque;

    const animacion = Animated.timing(progreso, {
        toValue: 1,
        duration: duracion,
        delay: orden * CONFIG.separacionBloques,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
    });

    animacion.start();

    return () => animacion.stop();
    }, [inicioEntrada, orden, progreso]);

  const desplazamiento = progreso.interpolate({
    inputRange: [0, 1],
    outputRange: [CONFIG.desplazamientoBloque, 0],
  });

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progreso,
          transform:
            orden === 0
              ? []
              : [{ translateY: desplazamiento }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}