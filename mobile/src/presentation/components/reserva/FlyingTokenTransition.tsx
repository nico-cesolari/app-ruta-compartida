// Archivo: mobile/src/presentation/components/reserva/FlyingTokenTransition.tsx
/**
 * Responsabilidad: anima el comprobante desde el origen hasta la tarjeta de reserva.
 * Encapsula geometría, trayectoria y destellos sin acoplarlos a una pantalla.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  useAnimatedValue,
  StyleSheet,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { reservationColors as c } from '../../../core/theme/theme';
import { DestellosLlegadaReserva } from '../DestellosLlegadaReserva';

export interface PuntoAnimacion {
  x: number;
  y: number;
}

const TOKEN = 50;
const PASOS = 40;
const seno = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

type P = { x: number; y: number };
function bezier(P0: P, C1: P, C2: P, P1: P, t: number): P {
  const u = 1 - t;
  return {
    x: u * u * u * P0.x + 3 * u * u * t * C1.x + 3 * u * t * t * C2.x + t * t * t * P1.x,
    y: u * u * u * P0.y + 3 * u * u * t * C1.y + 3 * u * t * t * C2.y + t * t * t * P1.y,
  };
}

export function FlyingTokenTransition({
  activa,
  origen,
  destino,
  reducirMovimiento = false,
  destellosAlLlegar = false,
  onArribo,
}: {
  activa: boolean;
  origen: PuntoAnimacion | null;
  destino: PuntoAnimacion | null;
  reducirMovimiento?: boolean;
  /** Activa los destellos solo en la transición hacia la lista de reservas. */
  destellosAlLlegar?: boolean;
  onArribo: () => void;
}) {
  const progreso = useAnimatedValue(0);
  const salida = useAnimatedValue(1);
  const [ruta, setRuta] = useState<{ o: PuntoAnimacion; d: PuntoAnimacion } | null>(null);
  const [saliendo, setSaliendo] = useState(false);
  const [destellosActivos, setDestellosActivos] = useState(false);
  const onArriboRef = useRef(onArribo);

  useEffect(() => {
    onArriboRef.current = onArribo;
  }, [onArribo]);

  useEffect(() => {
    if (!activa || reducirMovimiento || !origen || !destino) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRuta({ o: origen, d: destino });
    progreso.setValue(0);
    salida.setValue(1);
    // Un único recorrido evita el quiebre entre la caída inicial y el arco.
    // La curva cúbica y la aceleración progresiva hacen que parezca un lanzamiento desde la mano.
    const vuelo = Animated.timing(progreso, {
      toValue: 1,
      duration: 980,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    vuelo.start(({ finished }) => {
      if (!finished) return;
      setSaliendo(true);
      if (destellosAlLlegar) setDestellosActivos(true);
      onArriboRef.current();
      Animated.timing(salida, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start(() => setSaliendo(false));
    });
    return () => vuelo.stop();
  }, [activa, origen, destino, reducirMovimiento, progreso, salida, destellosAlLlegar]);

  if (!ruta || reducirMovimiento || (!activa && !saliendo && !destellosActivos)) return null;

  const { o, d } = ruta;
  // Una sola Bézier cúbica conserva una tangente continua desde la mano hasta la tarjeta.
  // La curva es contenida: sale hacia delante, toma un arco leve y aterriza sin un cambio brusco.
  const desplazamientoX = d.x - o.x;
  const desplazamientoY = d.y - o.y;
  const C1 = {
    x: o.x + desplazamientoX * 0.24,
    y: o.y - Math.max(10, Math.min(24, Math.abs(desplazamientoY) * 0.05)),
  };
  const C2 = {
    x: d.x - desplazamientoX * 0.18,
    y: d.y - Math.max(14, Math.min(32, Math.abs(desplazamientoY) * 0.08)),
  };
  const ks = Array.from({ length: PASOS + 1 }, (_, i) => i / PASOS);
  const puntos = (atraso: number) =>
    ks.map(k => bezier(o, C1, C2, d, seno(Math.max(0, k - atraso))));
  const tx = (atraso: number) => progreso.interpolate({
    inputRange: ks,
    outputRange: puntos(atraso).map(p => p.x - o.x),
  });
  const ty = (atraso: number) => progreso.interpolate({
    inputRange: ks,
    outputRange: puntos(atraso).map(p => p.y - o.y),
  });
  const giro = progreso.interpolate({
    inputRange: ks,
    outputRange: ks.map(k => String(3.5 * Math.sin(Math.PI * k)) + 'deg'),
  });
  const escalaVuelo = progreso.interpolate({
    inputRange: ks,
    outputRange: ks.map(k => {
      const t = seno(k);
      return 0.86 + 0.14 * t + 0.025 * Math.sin(Math.PI * t);
    }),
  });
  const escalaSalida = salida.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] });
  const escala = Animated.multiply(escalaVuelo, escalaSalida);
  const estela = [0.025, 0.055, 0.085, 0.115, 0.145, 0.175, 0.205];
  const trayectoriaSvg = `M ${o.x} ${o.y} C ${C1.x} ${C1.y}, ${C2.x} ${C2.y}, ${d.x} ${d.y}`;
  const opacidadTrayectoria = progreso.interpolate({
    inputRange: [0, 0.05, 0.72, 1],
    outputRange: [0, 0.82, 0.58, 0],
    extrapolate: 'clamp',
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <DestellosLlegadaReserva
        activa={destellosActivos}
        centro={ruta?.d ?? null}
        reducirMovimiento={reducirMovimiento}
        onCompletar={() => setDestellosActivos(false)}
      />
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { opacity: opacidadTrayectoria }]}
      >
        <Svg width="100%" height="100%">
          <Path
            d={trayectoriaSvg}
            fill="none"
            stroke="#F5A524"
            strokeWidth={9}
            strokeOpacity={0.18}
            strokeLinecap="round"
          />
          <Path
            d={trayectoriaSvg}
            fill="none"
            stroke="#F5A524"
            strokeWidth={2.5}
            strokeDasharray={[3, 8]}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ondaToken,
          {
            width: TOKEN + 18,
            height: TOKEN + 18,
            borderRadius: (TOKEN + 18) / 2,
            left: o.x - (TOKEN + 18) / 2,
            top: o.y - (TOKEN + 18) / 2,
            opacity: progreso.interpolate({
              inputRange: ks,
              outputRange: ks.map(k => Math.max(0, 0.18 * (1 - k))),
            }),
            transform: [
              { translateX: tx(0) },
              { translateY: ty(0) },
              { scale: progreso.interpolate({ inputRange: ks, outputRange: ks.map(k => 0.72 + 0.64 * seno(k)) }) },
            ],
          },
        ]}
      />
      {estela.map((atraso, indice) => {
        const tamano = 16 - indice * 1.6;
        return (
          <Animated.View
            key={indice}
            style={{
              position: 'absolute',
              left: o.x - tamano / 2,
              top: o.y - tamano / 2 + (indice % 2 ? 4 : -4),
              width: tamano,
              height: tamano,
              borderRadius: tamano / 2,
              backgroundColor: indice % 2 ? '#F5A524' : c.brand,
              opacity: Animated.multiply(
                salida,
                progreso.interpolate({
                  inputRange: ks,
                  outputRange: ks.map(k => Math.min(1, 0.32 + k * 2.8) * (0.52 - indice * 0.045)),
                }),
              ),
              transform: [
                { translateX: tx(atraso) },
                { translateY: ty(atraso) },
                { scale: progreso.interpolate({ inputRange: ks, outputRange: ks.map(k => 0.58 + 0.42 * seno(k)) }) },
              ],
            }}
          />
        );
      })}
      <Animated.View
        style={[
          styles.tokenVolador,
          {
            width: TOKEN,
            height: TOKEN,
            borderRadius: TOKEN / 2,
            left: o.x - TOKEN / 2,
            top: o.y - TOKEN / 2,
            // Visible desde el primer instante para que se perciba que sale del centro del auto.
            opacity: Animated.multiply(
              salida,
              progreso.interpolate({
                inputRange: [0, 0.025, 0.12, 0.9, 1],
                outputRange: [0, 1, 1, 1, 0],
                extrapolate: 'clamp',
              }),
            ),
            transform: [
              { translateX: tx(0) },
              { translateY: ty(0) },
              { rotate: giro },
              { scale: escala },
            ],
          },
        ]}
      >
        <Svg width={28} height={28} viewBox="0 0 24 24">
          <Path d="M7 3.5h7.2L17.5 7v13.5H7Z" fill="none" stroke="#FFFFFF" strokeWidth={1.7} strokeLinejoin="round" />
          <Path d="M14 3.8V7h3.2M9.5 11h5.5M9.5 14.5h5" stroke="#FFFFFF" strokeWidth={1.7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  ondaToken: { position: 'absolute', backgroundColor: c.brandSoft, borderWidth: 1, borderColor: c.brandLight },
  tokenVolador: { position: 'absolute', width: TOKEN, height: TOKEN, borderRadius: TOKEN / 2, backgroundColor: c.brand, borderWidth: 0, shadowColor: c.brand, shadowOpacity: 0.34, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 9, alignItems: 'center', justifyContent: 'center' },
});
