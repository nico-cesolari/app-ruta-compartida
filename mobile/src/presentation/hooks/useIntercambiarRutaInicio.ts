// Archivo: mobile/src/presentation/hooks/useIntercambiarRutaInicio.ts
import { useCallback, type MutableRefObject } from 'react';
import { Animated } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { LocalidadArgentina } from '../../modules/localidades';

interface Referencias {
  revisionOrigen: MutableRefObject<number>;
  intercambioRotado: MutableRefObject<boolean>;
  origenSeleccionado: MutableRefObject<LocalidadArgentina | null>;
  destinoSeleccionado: MutableRefObject<LocalidadArgentina | null>;
  origenFueUbicacionActual: MutableRefObject<boolean>;
  origenLimpiadoManualmente: MutableRefObject<boolean>;
  secuenciaOrigen: MutableRefObject<boolean>;
}

interface Animaciones {
  intercambio: Animated.Value;
  origenRuta: Animated.Value;
  destinoRuta: Animated.Value;
  rellenoOrigen: Animated.Value;
  rellenoDestino: Animated.Value;
  confirmacionOrigen: Animated.Value;
  destinoActivado: Animated.Value;
}

interface Acciones {
  setOrigen: (localidad: LocalidadArgentina | null) => void;
  setDestino: (localidad: LocalidadArgentina | null) => void;
  setOrigenConfirmado: (confirmado: boolean) => void;
  setSecuenciaOrigenActiva: (activa: boolean) => void;
  setErrorUbicacion: (error: string | null) => void;
}

interface Props {
  origen: LocalidadArgentina | null;
  destino: LocalidadArgentina | null;
  reducirMovimiento: boolean | null;
  referencias: Referencias;
  animaciones: Animaciones;
  acciones: Acciones;
  limpiarTemporizadoresOrigen: () => void;
}

/** Intercambia origen y destino con transición o actualización instantánea según accesibilidad. */
export function useIntercambiarRutaInicio({
  origen,
  destino,
  reducirMovimiento,
  referencias,
  animaciones,
  acciones,
  limpiarTemporizadoresOrigen,
}: Props) {
  return useCallback(() => {
    referencias.revisionOrigen.current += 1;
    const origenActual = origen;
    const destinoActual = destino;
    const rotacionObjetivo = referencias.intercambioRotado.current ? 0 : 180;
    referencias.intercambioRotado.current = !referencias.intercambioRotado.current;
    void Haptics.selectionAsync().catch(() => undefined);

    /** Aplica el intercambio al formulario y reinicia las animaciones ligadas al orden de la ruta. */
    const aplicarIntercambio = () => {
      referencias.origenFueUbicacionActual.current = false;
      referencias.origenSeleccionado.current = destinoActual;
      referencias.destinoSeleccionado.current = origenActual;
      referencias.origenLimpiadoManualmente.current = !destinoActual;
      acciones.setOrigen(destinoActual);
      acciones.setDestino(origenActual);

      animaciones.rellenoOrigen.stopAnimation();
      animaciones.rellenoDestino.stopAnimation();
      animaciones.rellenoOrigen.setValue(0);
      animaciones.rellenoDestino.setValue(0);
      acciones.setOrigenConfirmado(false);
      animaciones.confirmacionOrigen.setValue(1);
      animaciones.destinoActivado.setValue(0);

      limpiarTemporizadoresOrigen();
      referencias.secuenciaOrigen.current = false;
      acciones.setSecuenciaOrigenActiva(false);
      acciones.setErrorUbicacion(null);
      animaciones.origenRuta.setValue(0);
      animaciones.destinoRuta.setValue(0);
    };

    if (reducirMovimiento !== false) {
      animaciones.intercambio.setValue(rotacionObjetivo);
      animaciones.origenRuta.setValue(0);
      animaciones.destinoRuta.setValue(0);
      aplicarIntercambio();
      return;
    }

    Animated.parallel([
      Animated.timing(animaciones.intercambio, {
        toValue: rotacionObjetivo,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(animaciones.origenRuta, {
        toValue: 10,
        duration: 90,
        useNativeDriver: true,
      }),
      Animated.timing(animaciones.destinoRuta, {
        toValue: -10,
        duration: 90,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (!finished) return;
      aplicarIntercambio();

      Animated.parallel([
        Animated.timing(animaciones.origenRuta, {
          toValue: 0,
          duration: 130,
          useNativeDriver: true,
        }),
        Animated.timing(animaciones.destinoRuta, {
          toValue: 0,
          duration: 130,
          useNativeDriver: true,
        }),
      ]).start();
    });
  }, [
    acciones.setDestino,
    acciones.setErrorUbicacion,
    acciones.setOrigen,
    acciones.setOrigenConfirmado,
    acciones.setSecuenciaOrigenActiva,
    animaciones.confirmacionOrigen,
    animaciones.destinoActivado,
    animaciones.destinoRuta,
    animaciones.intercambio,
    animaciones.origenRuta,
    animaciones.rellenoDestino,
    animaciones.rellenoOrigen,
    destino,
    limpiarTemporizadoresOrigen,
    origen,
    reducirMovimiento,
    referencias.destinoSeleccionado,
    referencias.intercambioRotado,
    referencias.origenFueUbicacionActual,
    referencias.origenLimpiadoManualmente,
    referencias.origenSeleccionado,
    referencias.revisionOrigen,
    referencias.secuenciaOrigen,
  ]);
}
