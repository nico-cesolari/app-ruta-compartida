// Archivo: mobile/src/presentation/components/auth/TildeDibujado.tsx
/** Dibuja el tilde de confirmación con un trazo SVG animado. */
import React, { useEffect } from 'react';
import Svg, { Path } from 'react-native-svg';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { REGISTRO_EXITO } from '../../animations/registroExito.config';

const RutaAnimada = Animated.createAnimatedComponent(Path);

interface Props {
  visible: boolean;
  reducirMovimiento: boolean;
}

/** Muestra el tilde blanco cuando la API confirma el registro. */
export function TildeDibujado({ visible, reducirMovimiento }: Props) {
  const trazo = useSharedValue(26);

  useEffect(() => {
    if (!visible) {
      trazo.value = 26;
      return;
    }
    trazo.value = withTiming(0, {
      duration: reducirMovimiento ? 0 : REGISTRO_EXITO.CHECK_MS,
    });
  }, [visible, reducirMovimiento, trazo]);

  const propsAnimadas = useAnimatedProps(() => ({
    strokeDashoffset: trazo.value,
  }));

  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" accessibilityLabel="Verificado">
      <RutaAnimada
        d="M4.5 12.5 9.5 17.5 19.5 6.5"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={2.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={26}
        animatedProps={propsAnimadas}
      />
    </Svg>
  );
}
