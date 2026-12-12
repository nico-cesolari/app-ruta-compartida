// Archivo: mobile/src/presentation/hooks/useRechazoRutaInicio.ts
/**
 * Gestiona el estado visual y la animación al rechazar una ruta duplicada.
 * Encapsula vibración, temporizador y limpieza de la animación.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';
import * as Haptics from 'expo-haptics';

export function useRechazoRutaInicio(reducirMovimiento: boolean | null) {
  const [rutaRechazada, setRutaRechazada] = useState(false);
  const [desplazamientoRechazoRuta] = useState(() => new Animated.Value(0));
  const temporizadorRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const limpiarRechazoRuta = useCallback(() => {
    if (temporizadorRef.current) clearTimeout(temporizadorRef.current);
    temporizadorRef.current = null;
    setRutaRechazada(false);
    desplazamientoRechazoRuta.stopAnimation();
    desplazamientoRechazoRuta.setValue(0);
  }, [desplazamientoRechazoRuta]);

  const rechazarRutaDuplicada = useCallback(() => {
    setRutaRechazada(true);
    if (temporizadorRef.current) clearTimeout(temporizadorRef.current);
    desplazamientoRechazoRuta.stopAnimation();
    desplazamientoRechazoRuta.setValue(0);

    if (reducirMovimiento !== true) {
      Animated.sequence([
        Animated.timing(desplazamientoRechazoRuta, {
          toValue: -9,
          duration: 54,
          useNativeDriver: true,
        }),
        Animated.timing(desplazamientoRechazoRuta, {
          toValue: 9,
          duration: 62,
          useNativeDriver: true,
        }),
        Animated.timing(desplazamientoRechazoRuta, {
          toValue: -5,
          duration: 48,
          useNativeDriver: true,
        }),
        Animated.spring(desplazamientoRechazoRuta, {
          toValue: 0,
          stiffness: 420,
          damping: 13,
          mass: 0.55,
          useNativeDriver: true,
        }),
      ]).start();
    }

    temporizadorRef.current = setTimeout(() => {
      setRutaRechazada(false);
      temporizadorRef.current = null;
    }, 1500);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
  }, [desplazamientoRechazoRuta, reducirMovimiento]);

  useEffect(() => () => {
    if (temporizadorRef.current) clearTimeout(temporizadorRef.current);
    desplazamientoRechazoRuta.stopAnimation();
  }, [desplazamientoRechazoRuta]);

  return {
    rutaRechazada,
    desplazamientoRechazoRuta,
    rechazarRutaDuplicada,
    limpiarRechazoRuta,
  };
}
