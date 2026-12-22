// Archivo: mobile/src/presentation/components/inicio/AnimacionRutaConectores.tsx
import { Animated, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../../../core/theme/theme';
import { useTema } from '../../context/TemaContext';
import type { LocalidadArgentina } from '../LocalidadAutocomplete';
import { styles } from '../../styles/PantallaInicio.styles';
import { busqueda } from '../../styles/BusquedaPasajero.styles';

interface Props {
  origenSeleccionado: LocalidadArgentina | null;
  destinoSeleccionado: LocalidadArgentina | null;
  rutaRechazada: boolean;
  centroOrigen: number;
  centroDestino: number;
  progresoContornoOrigen: Animated.Value;
  progresoRellenoOrigen: Animated.Value;
  progresoFlujoRuta: Animated.Value;
  progresoContornoDestino: Animated.Value;
  progresoRellenoDestino: Animated.Value;
  progresoAlturaRuta: Animated.Value;
  alturaFlujoRuta: number;
  setAlturaFlujoRuta: (altura: number) => void;
  disenoBusqueda?: boolean;
}

/** Alinea cada marcador con el centro medido de su etiqueta y anima el conector. */
export function AnimacionRutaConectores({
  origenSeleccionado,
  destinoSeleccionado,
  rutaRechazada,
  centroOrigen,
  centroDestino,
  progresoContornoOrigen,
  progresoRellenoOrigen,
  progresoFlujoRuta,
  progresoContornoDestino,
  progresoRellenoDestino,
  progresoAlturaRuta,
  alturaFlujoRuta,
  setAlturaFlujoRuta,
  disenoBusqueda = false,
}: Props) {
  const d = disenoBusqueda ? busqueda : undefined;
  const { oscuro } = useTema();
  const alturaLinea = Math.max(0, centroDestino - centroOrigen);
  // react-native-svg necesita colores planos; DynamicColorIOS devuelve un objeto.
  const colorInicioGradiente = oscuro ? '#FFD0B3' : '#A63D00';

  return (
    <View pointerEvents="none" style={styles.rutaConectores}>
      <View style={[styles.marcadorContenedor, { top: Math.max(0, centroOrigen - 9) }]}>
        <View style={[styles.marcadorOrigenRuta, d?.anillo, rutaRechazada && styles.marcadorRechazado]} />
        {origenSeleccionado && !rutaRechazada ? (
          <Animated.View
            style={[
              styles.marcadorOrigenConfirmado,
              d?.anillo,
              {
                opacity: progresoContornoOrigen,
                transform: [{
                  scale: progresoContornoOrigen.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.84, 1],
                    extrapolate: 'clamp',
                  }),
                }],
              },
            ]}
          >
            <Animated.View
              style={[
                styles.marcadorRellenoCircular,
                d?.punto,
                {
                  opacity: progresoRellenoOrigen,
                  transform: [{
                    scale: progresoRellenoOrigen.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.12, 1],
                      extrapolate: 'clamp',
                    }),
                  }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.brilloFluidoCircular,
                {
                  opacity: progresoFlujoRuta.interpolate({
                    inputRange: [0, 0.04, 0.13, 0.25],
                    outputRange: [0, 0.52, 0.22, 0],
                    extrapolate: 'clamp',
                  }),
                  transform: [{
                    scale: progresoFlujoRuta.interpolate({
                      inputRange: [0, 0.05, 0.2],
                      outputRange: [0.1, 1, 1.45],
                      extrapolate: 'clamp',
                    }),
                  }],
                },
              ]}
            />
          </Animated.View>
        ) : null}
      </View>

      <View
        style={[styles.lineaRutaFlexible, { top: centroOrigen, height: alturaLinea }]}
        onLayout={evento => {
          const altura = evento.nativeEvent.layout.height;
          if (altura > 0 && Math.abs(altura - alturaFlujoRuta) > 1) setAlturaFlujoRuta(altura);
        }}
      >
        <View style={[styles.lineaRutaBase, d?.lineaPunteada, rutaRechazada && styles.lineaRutaRechazada]} />
        <Animated.View
          style={[
            styles.lineaRutaLiquida,
            d?.lineaSolida,
            rutaRechazada && styles.lineaRutaRechazada,
            {
              height: progresoAlturaRuta.interpolate({
                inputRange: [0, 1],
                outputRange: [0, alturaFlujoRuta],
              }),
            },
          ]}
        >
          {destinoSeleccionado ? (
            <Svg width={4} height="100%" viewBox="0 0 4 100" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="gradienteRutaCompleta" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset={0} stopColor={colorInicioGradiente} />
                  <Stop offset={1} stopColor="#C44600" />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width={4} height={100} fill="url(#gradienteRutaCompleta)" />
            </Svg>
          ) : (
            <View style={styles.lineaRutaSegmentoCompleto} />
          )}
        </Animated.View>
        <Animated.View
          style={[
            styles.gotaRuta,
            rutaRechazada && styles.lineaRutaRechazada,
            {
              opacity: progresoFlujoRuta.interpolate({
                inputRange: [0, 0.08, 0.9, 1],
                outputRange: [0, 1, 1, 0],
                extrapolate: 'clamp',
              }),
              transform: [
                {
                  translateY: progresoFlujoRuta.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Math.max(0, alturaFlujoRuta - 6)],
                    extrapolate: 'clamp',
                  }),
                },
                {
                  scale: progresoFlujoRuta.interpolate({
                    inputRange: [0, 0.4, 1],
                    outputRange: [0.72, 1.12, 0.78],
                    extrapolate: 'clamp',
                  }),
                },
              ],
            },
          ]}
        />
      </View>

      <View style={[styles.marcadorContenedor, { top: Math.max(0, centroDestino - 9) }]}>
        <View style={[styles.marcadorDestinoRuta, d?.rombo, rutaRechazada && styles.marcadorRechazado]} />
        {destinoSeleccionado && !rutaRechazada ? (
          <Animated.View
            style={[
              styles.marcadorDestinoConfirmado,
              d?.rombo,
              {
                opacity: progresoContornoDestino,
                transform: [
                  { rotate: '45deg' },
                  {
                    scale: progresoContornoDestino.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.84, 1],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          >
            <Animated.View
              style={[
                styles.marcadorRellenoRombo,
                {
                  opacity: progresoRellenoDestino,
                  transform: [{
                    scale: progresoRellenoDestino.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.12, 1],
                      extrapolate: 'clamp',
                    }),
                  }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.brilloFluidoRombo,
                {
                  opacity: progresoFlujoRuta.interpolate({
                    inputRange: [0.74, 0.9, 0.98, 1],
                    outputRange: [0, 0.52, 0.22, 0],
                    extrapolate: 'clamp',
                  }),
                  transform: [{
                    scale: progresoFlujoRuta.interpolate({
                      inputRange: [0.74, 0.9, 1],
                      outputRange: [0.1, 1.35, 0.9],
                      extrapolate: 'clamp',
                    }),
                  }],
                },
              ]}
            />
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}
