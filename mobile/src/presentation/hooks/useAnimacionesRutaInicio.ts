// Archivo: mobile/src/presentation/hooks/useAnimacionesRutaInicio.ts
/**
 * Responsabilidad: controla las animaciones visuales de la ruta y sus dos extremos.
 * No consulta ubicaciones ni modifica el formulario de búsqueda.
 */
import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { Animated, Easing } from 'react-native';

interface Props {
  origenSeleccionado: unknown;
  destinoSeleccionado: unknown;
  rutaRechazada: boolean;
  reducirMovimiento: boolean | null;
  precargandoBusquedaReciente: boolean;
  setOrigenConfirmadoAnimado: Dispatch<SetStateAction<boolean>>;
  setDestinoConfirmadoAnimado: Dispatch<SetStateAction<boolean>>;
}

const DURACION_CONFIRMACION_MS = 300;
const DURACION_CONTORNO_MS = 190;

export function useAnimacionesRutaInicio({
  origenSeleccionado,
  destinoSeleccionado,
  rutaRechazada,
  reducirMovimiento,
  precargandoBusquedaReciente,
  setOrigenConfirmadoAnimado,
  setDestinoConfirmadoAnimado,
}: Props) {
  const [animacionIntercambio] = useState(() => new Animated.Value(0));
  const [animacionOrigenRuta] = useState(() => new Animated.Value(0));
  const [animacionDestinoRuta] = useState(() => new Animated.Value(0));
  const [progresoConfirmacionOrigen] = useState(() => new Animated.Value(0));
  const [progresoConfirmacionDestino] = useState(() => new Animated.Value(0));
  const [progresoDestinoActivado] = useState(() => new Animated.Value(0));
  const [progresoRellenoOrigen] = useState(() => new Animated.Value(0));
  const [progresoRellenoDestino] = useState(() => new Animated.Value(0));
  const [progresoContornoOrigen] = useState(() => new Animated.Value(0));
  const [progresoContornoDestino] = useState(() => new Animated.Value(0));
  // El valor de altura usa JS; opacidad y transformaciones pueden usar el driver nativo.
  const [progresoFlujoRuta] = useState(() => new Animated.Value(0));
  const [progresoAlturaRuta] = useState(() => new Animated.Value(0));
  const [alturaFlujoRuta, setAlturaFlujoRuta] = useState(64);

  useEffect(() => {
    const animarContorno = (progreso: Animated.Value, seleccionado: boolean) => {
      progreso.stopAnimation();
      const destino = seleccionado && !rutaRechazada ? 1 : 0;
      if (reducirMovimiento === true) {
        progreso.setValue(destino);
        return;
      }
      Animated.timing(progreso, {
        toValue: destino,
        duration: DURACION_CONTORNO_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    };

    animarContorno(progresoContornoOrigen, Boolean(origenSeleccionado) && !rutaRechazada);
    animarContorno(progresoContornoDestino, Boolean(destinoSeleccionado) && !rutaRechazada);

    return () => {
      progresoContornoOrigen.stopAnimation();
      progresoContornoDestino.stopAnimation();
    };
  }, [
    origenSeleccionado,
    destinoSeleccionado,
    rutaRechazada,
    reducirMovimiento,
    progresoContornoOrigen,
    progresoContornoDestino,
  ]);

  const completarRellenoOrigen = useCallback(() => {
    progresoRellenoOrigen.stopAnimation();
    if (!origenSeleccionado || rutaRechazada) {
      progresoRellenoOrigen.setValue(0);
      return;
    }
    if (reducirMovimiento !== false) {
      progresoRellenoOrigen.setValue(1);
      return;
    }
    progresoRellenoOrigen.setValue(0);
    Animated.timing(progresoRellenoOrigen, {
      toValue: 1,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progresoRellenoOrigen, origenSeleccionado, rutaRechazada, reducirMovimiento]);

  useEffect(() => {
    if (precargandoBusquedaReciente) return;

    progresoFlujoRuta.stopAnimation();
    progresoAlturaRuta.stopAnimation();
    progresoRellenoOrigen.stopAnimation();
    progresoRellenoDestino.stopAnimation();

    const origenCompleto = Boolean(origenSeleccionado) && !rutaRechazada;
    const destinoCompleto = Boolean(destinoSeleccionado) && !rutaRechazada;
    const alturaObjetivo = origenCompleto ? (destinoCompleto ? 1 : 0.5) : 0;

    if (reducirMovimiento !== false) {
      progresoRellenoOrigen.setValue(origenCompleto ? 1 : 0);
      progresoRellenoDestino.setValue(destinoCompleto ? 1 : 0);
      progresoAlturaRuta.setValue(alturaObjetivo);
      progresoFlujoRuta.setValue(destinoCompleto ? 1 : 0);
      return;
    }

    Animated.timing(progresoRellenoOrigen, {
      toValue: origenCompleto ? 1 : 0,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    Animated.timing(progresoRellenoDestino, {
      toValue: destinoCompleto ? 1 : 0,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    Animated.timing(progresoAlturaRuta, {
      toValue: alturaObjetivo,
      duration: destinoCompleto ? 400 : 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    if (destinoCompleto) {
      progresoFlujoRuta.setValue(0);
      Animated.sequence([
        Animated.delay(120),
        Animated.timing(progresoFlujoRuta, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      progresoFlujoRuta.setValue(0);
    }

    return () => {
      progresoFlujoRuta.stopAnimation();
      progresoAlturaRuta.stopAnimation();
      progresoRellenoOrigen.stopAnimation();
      progresoRellenoDestino.stopAnimation();
    };
  }, [
    origenSeleccionado,
    destinoSeleccionado,
    rutaRechazada,
    reducirMovimiento,
    precargandoBusquedaReciente,
    progresoFlujoRuta,
    progresoAlturaRuta,
    progresoRellenoOrigen,
    progresoRellenoDestino,
  ]);

  const animarConfirmacionOrigen = useCallback(() => {
    setOrigenConfirmadoAnimado(true);
    progresoConfirmacionOrigen.stopAnimation();
    if (reducirMovimiento !== false) {
      progresoConfirmacionOrigen.setValue(1);
      return;
    }
    progresoConfirmacionOrigen.setValue(0);
    Animated.timing(progresoConfirmacionOrigen, {
      toValue: 1,
      duration: DURACION_CONFIRMACION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progresoConfirmacionOrigen, reducirMovimiento, setOrigenConfirmadoAnimado]);

  const animarConfirmacionDestino = useCallback((retrasoMs = 0) => {
    setDestinoConfirmadoAnimado(true);
    progresoConfirmacionDestino.stopAnimation();
    if (reducirMovimiento !== false) {
      progresoConfirmacionDestino.setValue(1);
      return;
    }
    progresoConfirmacionDestino.setValue(0);
    const confirmar = Animated.timing(progresoConfirmacionDestino, {
      toValue: 1,
      duration: DURACION_CONFIRMACION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    if (retrasoMs > 0) Animated.sequence([Animated.delay(retrasoMs), confirmar]).start();
    else confirmar.start();
  }, [progresoConfirmacionDestino, reducirMovimiento, setDestinoConfirmadoAnimado]);

  return {
    animacionIntercambio,
    animacionOrigenRuta,
    animacionDestinoRuta,
    progresoConfirmacionOrigen,
    progresoConfirmacionDestino,
    progresoDestinoActivado,
    progresoRellenoOrigen,
    progresoRellenoDestino,
    progresoContornoOrigen,
    progresoContornoDestino,
    progresoFlujoRuta,
    progresoAlturaRuta,
    alturaFlujoRuta,
    setAlturaFlujoRuta,
    completarRellenoOrigen,
    animarConfirmacionOrigen,
    animarConfirmacionDestino,
  };
}
