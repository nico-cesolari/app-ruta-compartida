// Archivo: mobile/src/presentation/hooks/useAnimacionPestanasChat.ts
import { useCallback, useState, type Dispatch, type SetStateAction } from 'react';
import { Animated, Easing } from 'react-native';
import { spacing } from '../../core/theme/theme';
import type { TipoConversacionChat } from '../../modules/mensajeria';

interface Props {
  tipoLista: TipoConversacionChat;
  setTipoLista: Dispatch<SetStateAction<TipoConversacionChat>>;
  reducirMovimiento: boolean;
}

/** Encapsula la píldora, los textos y la transición entre listas de chats. */
export function useAnimacionPestanasChat({
  tipoLista,
  setTipoLista,
  reducirMovimiento,
}: Props) {
  const [anchoTabs, setAnchoTabs] = useState(0);
  const [progresoPildora] = useState(() => new Animated.Value(tipoLista === 'amigo' ? 1 : 0));
  const [progresoTextoPestanas] = useState(() => new Animated.Value(tipoLista === 'amigo' ? 1 : 0));
  const [escalaPildora] = useState(() => new Animated.Value(1));
  const [opacidadPildora] = useState(() => new Animated.Value(1));
  const [opacidadContenidoLista] = useState(() => new Animated.Value(1));
  const [desplazamientoContenidoLista] = useState(() => new Animated.Value(0));

  const anchoSegmento = Math.max(0, (anchoTabs - 2 - spacing.xs * 2) / 2);
  const desplazamientoPildora = progresoPildora.interpolate({
    inputRange: [0, 1],
    outputRange: [0, anchoSegmento],
  });
  const opacidadViajesNormal = progresoTextoPestanas.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });
  const opacidadViajesActiva = progresoTextoPestanas.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const opacidadAmigosNormal = progresoTextoPestanas.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const opacidadAmigosActiva = progresoTextoPestanas.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const seleccionarTipoLista = useCallback((tipo: TipoConversacionChat) => {
    if (tipo === tipoLista) return;
    const objetivo = tipo === 'amigo' ? 1 : 0;
    progresoPildora.stopAnimation();
    progresoTextoPestanas.stopAnimation();
    opacidadPildora.stopAnimation();
    opacidadContenidoLista.stopAnimation();
    desplazamientoContenidoLista.stopAnimation();
    setTipoLista(tipo);

    if (reducirMovimiento) {
      progresoPildora.setValue(objetivo);
      escalaPildora.setValue(1);
      opacidadPildora.setValue(0);
      opacidadContenidoLista.setValue(0);
      desplazamientoContenidoLista.setValue(0);
      Animated.parallel([
        Animated.timing(opacidadPildora, {
          toValue: 1,
          duration: 150,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(progresoTextoPestanas, {
          toValue: objetivo,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacidadContenidoLista, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
      return;
    }

    opacidadPildora.setValue(1);
    Animated.spring(progresoPildora, {
      toValue: objetivo,
      stiffness: 280,
      damping: 27,
      mass: 0.75,
      useNativeDriver: true,
    }).start();
    Animated.timing(progresoTextoPestanas, {
      toValue: objetivo,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    opacidadContenidoLista.setValue(0);
    desplazamientoContenidoLista.setValue(tipo === 'amigo' ? 22 : -22);
    Animated.parallel([
      Animated.timing(opacidadContenidoLista, {
        toValue: 1,
        duration: 250,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(desplazamientoContenidoLista, {
        toValue: 0,
        duration: 250,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [
    tipoLista,
    setTipoLista,
    reducirMovimiento,
    progresoPildora,
    progresoTextoPestanas,
    escalaPildora,
    opacidadPildora,
    opacidadContenidoLista,
    desplazamientoContenidoLista,
  ]);

  const presionarPildora = useCallback(() => {
    if (reducirMovimiento) return;
    escalaPildora.stopAnimation();
    Animated.spring(escalaPildora, {
      toValue: 0.97,
      stiffness: 360,
      damping: 24,
      mass: 0.6,
      useNativeDriver: true,
    }).start();
  }, [reducirMovimiento, escalaPildora]);

  const soltarPildora = useCallback(() => {
    if (reducirMovimiento) {
      escalaPildora.setValue(1);
      return;
    }
    escalaPildora.stopAnimation();
    Animated.spring(escalaPildora, {
      toValue: 1,
      stiffness: 360,
      damping: 25,
      mass: 0.6,
      useNativeDriver: true,
    }).start();
  }, [reducirMovimiento, escalaPildora]);

  return {
    anchoTabs,
    setAnchoTabs,
    anchoSegmento,
    progresoPildora,
    progresoTextoPestanas,
    desplazamientoPildora,
    escalaPildora,
    opacidadPildora,
    opacidadContenidoLista,
    desplazamientoContenidoLista,
    opacidadViajesNormal,
    opacidadViajesActiva,
    opacidadAmigosNormal,
    opacidadAmigosActiva,
    seleccionarTipoLista,
    presionarPildora,
    soltarPildora,
  };
}
