
// Archivo: mobile/src/presentation/components/auth/IndicadorProgresoRegistro.tsx
/** Muestra el avance real de las etapas de registro. */
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { LogoPin } from '../marca/LogoPin';
import { REGISTRO_EXITO } from '../../animations/registroExito.config';

interface Props {
  pasoActual: number;
  totalPasos: 1 | 2 | 3;
  etiqueta: string;
  verificacionExitosa?: boolean;
  reducirMovimiento?: boolean;
}

/** Dibuja los segmentos y anima el cierre del último paso de registro. */
export function IndicadorProgresoRegistro({
  pasoActual,
  totalPasos,
  etiqueta,
  verificacionExitosa = false,
  reducirMovimiento = false,
}: Props) {
  const paso = Math.min(Math.max(Math.trunc(pasoActual), 1), totalPasos);
  const progresoFinal = useSharedValue(verificacionExitosa ? 1 : 0);
  const pulsoPin = useSharedValue(0);

  useEffect(() => {
    if (!verificacionExitosa) {
      progresoFinal.value = 0;
      pulsoPin.value = 0;
      return;
    }

    progresoFinal.value = withTiming(1, {
      duration: reducirMovimiento ? 0 : REGISTRO_EXITO.PROGRESS_MS,
    });

    if (reducirMovimiento) {
      pulsoPin.value = 0;
      return;
    }

    pulsoPin.value = withSequence(
      withTiming(1, { duration: REGISTRO_EXITO.HALO_MS / 2 }),
      withTiming(0, { duration: REGISTRO_EXITO.HALO_MS / 2 }),
    );
  }, [verificacionExitosa, reducirMovimiento, progresoFinal, pulsoPin]);

  const estiloUltimoSegmento = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progresoFinal.value,
      [0, 1],
      ['#E3E7EF', '#B45309'],
    ),
  }));

  const estiloHaloPin = useAnimatedStyle(() => ({
    opacity: interpolate(pulsoPin.value, [0, 0.5, 1], [0, 0.22, 0]),
    transform: [
      { scale: interpolate(pulsoPin.value, [0, 0.5, 1], [0.8, 1.25, 1.4]) },
    ],
  }));

  const estiloPin = useAnimatedStyle(() => ({
    opacity: verificacionExitosa ? 1 : 0.38,
    transform: [{ scale: 1 + pulsoPin.value * 0.25 }],
  }));

  const mostrarMarcadorFinal = totalPasos === 3 && paso === 3;

  return (
    <View
      style={styles.contenedor}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: totalPasos, now: paso }}
      accessibilityLabel={`Paso ${paso} de ${totalPasos}: ${etiqueta}`}
    >
      <View style={styles.informacion}>
        <Text style={styles.etiqueta}>{etiqueta}</Text>
        <Text style={styles.numero}>
          {totalPasos === 1 ? 'Último paso' : `Paso ${paso} de ${totalPasos}`}
        </Text>
      </View>

      <View
        style={[
          styles.filaProgreso,
          mostrarMarcadorFinal && styles.filaProgresoConMarcador,
        ]}
      >
        <View style={styles.segmentos}>
          {Array.from({ length: totalPasos }, (_, indice) => {
            const esUltimoPasoPendiente =
              totalPasos === 3 &&
              paso === 3 &&
              indice === 2 &&
              !verificacionExitosa;

            const activo = indice < paso && !esUltimoPasoPendiente;

            if (totalPasos === 3 && paso === 3 && indice === 2) {
              return (
                <Animated.View
                  key={indice}
                  style={[styles.segmento, estiloUltimoSegmento]}
                />
              );
            }

            return (
              <View
                key={indice}
                style={[styles.segmento, activo && styles.segmentoActivo]}
              />
            );
          })}
        </View>

        {mostrarMarcadorFinal ? (
          <View style={styles.marcadorFinal} accessible={false}>
            <Animated.View style={[styles.haloPin, estiloHaloPin]} />
            <Animated.View style={estiloPin}>
              <LogoPin tamano={13} color="#B45309" colorPunto="#FFFFFF" />
            </Animated.View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    width: '100%',
    marginTop: 4,
    marginBottom: 28,
  },
  informacion: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  etiqueta: {
    color: '#121C3D',
    fontSize: 13,
    fontWeight: '600',
  },
  numero: {
    color: '#5F6B80',
    fontSize: 12,
    fontWeight: '600',
  },
  filaProgreso: {
    position: 'relative',
  },
  filaProgresoConMarcador: {
    paddingRight: 17,
  },
  segmentos: {
    flexDirection: 'row',
    gap: 7,
    width: '100%',
  },
  segmento: {
    flex: 1,
    height: 5,
    borderRadius: 999,
    backgroundColor: '#E3E7EF',
  },
  segmentoActivo: {
    backgroundColor: '#B45309',
  },
  marcadorFinal: {
    position: 'absolute',
    right: -1,
    top: -7,
    width: 17,
    height: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  haloPin: {
    position: 'absolute',
    width: 21,
    height: 21,
    borderRadius: 11,
    backgroundColor: 'rgba(180,83,9,0.18)',
  },
});
