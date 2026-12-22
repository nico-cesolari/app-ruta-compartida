// Archivo: mobile/src/presentation/components/inicio/CamposOrigenDestinoInicio.tsx
/**
 * Responsabilidad: presenta origen, destino, intercambio y conectores animados.
 * Las transiciones y acciones pertenecen a la pantalla coordinadora.
 */
import { useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowUpDown } from 'lucide-react-native';
import { colors, spacing } from '../../../core/theme/design-system';
import type { LocalidadArgentina } from '../../../modules/localidades';
import { Icono } from '../Icono';
import { AnimacionRutaConectores } from './AnimacionRutaConectores';
import { styles } from '../../styles/PantallaInicio.styles';
import { useIdioma } from '../../context/IdiomaContext';

interface Props {
  origen: LocalidadArgentina | null;
  destino: LocalidadArgentina | null;
  rechazada: boolean;
  origenConfirmado: boolean;
  destinoConfirmado: boolean;
  animacionOrigen: Animated.Value;
  animacionDestino: Animated.Value;
  progresoContornoOrigen: Animated.Value;
  progresoRellenoOrigen: Animated.Value;
  progresoFlujoRuta: Animated.Value;
  progresoContornoDestino: Animated.Value;
  progresoRellenoDestino: Animated.Value;
  progresoAlturaRuta: Animated.Value;
  alturaFlujoRuta: number;
  setAlturaFlujoRuta: (altura: number) => void;
  progresoDestinoActivado: Animated.Value;
  progresoConfirmacionOrigen: Animated.Value;
  progresoConfirmacionDestino: Animated.Value;
  animacionIntercambio: Animated.Value;
  usandoUbicacion: boolean;
  mostrarUbicacionRapida?: boolean;
  onUsarUbicacionActual: () => void;
  onEditarOrigen: () => void;
  onEditarDestino: () => void;
  onIntercambiar: () => void;
}

export function CamposOrigenDestinoInicio({
  origen,
  destino,
  rechazada,
  origenConfirmado,
  destinoConfirmado,
  animacionOrigen,
  animacionDestino,
  progresoContornoOrigen,
  progresoRellenoOrigen,
  progresoFlujoRuta,
  progresoContornoDestino,
  progresoRellenoDestino,
  progresoAlturaRuta,
  alturaFlujoRuta,
  setAlturaFlujoRuta,
  progresoDestinoActivado,
  progresoConfirmacionOrigen,
  progresoConfirmacionDestino,
  animacionIntercambio,
  usandoUbicacion,
  mostrarUbicacionRapida = true,
  onUsarUbicacionActual,
  onEditarOrigen,
  onEditarDestino,
  onIntercambiar,
}: Props) {
  const { t } = useIdioma();
  const medidas = useRef({
    origen: { fila: 0, contenido: 0, etiqueta: 18 },
    destino: { fila: 0, contenido: 0, valorContenedor: 0, valor: 18 },
  });
  const [centros, setCentros] = useState({ origen: 18, destino: 102 });

  /** Recalcula el centro visual de Desde/Hasta a partir de sus posiciones medidas. */
  const actualizarMedida = (
    campo: 'origen' | 'destino',
    parte: 'fila' | 'contenido' | 'etiqueta' | 'valorContenedor' | 'valor',
    valor: number,
  ) => {
    if (campo === 'origen') {
      if (parte === 'valorContenedor' || parte === 'valor') return;
      medidas.current.origen[parte] = valor;
    } else {
      if (parte === 'etiqueta') return;
      medidas.current.destino[parte] = valor;
    }
    setCentros({
      origen: medidas.current.origen.fila + medidas.current.origen.contenido + medidas.current.origen.etiqueta,
      destino: medidas.current.destino.fila + medidas.current.destino.contenido + medidas.current.destino.valorContenedor + medidas.current.destino.valor,
    });
  };

  return (
    <View style={styles.rutaFilas}>
                            <AnimacionRutaConectores
                              origenSeleccionado={origen}
                              destinoSeleccionado={destino}
                              rutaRechazada={rechazada}
                              centroOrigen={centros.origen}
                              centroDestino={centros.destino}
                              progresoContornoOrigen={progresoContornoOrigen}
                              progresoRellenoOrigen={progresoRellenoOrigen}
                              progresoFlujoRuta={progresoFlujoRuta}
                              progresoContornoDestino={progresoContornoDestino}
                              progresoRellenoDestino={progresoRellenoDestino}
                              progresoAlturaRuta={progresoAlturaRuta}
                              alturaFlujoRuta={alturaFlujoRuta}
                              setAlturaFlujoRuta={setAlturaFlujoRuta}
                            />
                            <View style={styles.camposRuta}>
                              <Animated.View
                                onLayout={evento => actualizarMedida('origen', 'fila', evento.nativeEvent.layout.y)}
                                style={[styles.filaRuta, styles.filaRutaOrigen, rechazada && styles.filaRutaRechazada, { transform: [{ translateX: animacionOrigen }] }]}
                              >
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={origen ? t('home.changeOrigin').replace('{name}', origen.etiqueta) : t('home.chooseOrigin')}
                                  onPress={onEditarOrigen}
                                  onLayout={evento => actualizarMedida('origen', 'contenido', evento.nativeEvent.layout.y)}
                                  style={[styles.contenidoCampoRuta, styles.contenidoCampoOrigen]}
                                >
                                  <Text
                                    onLayout={evento => actualizarMedida('origen', 'etiqueta', evento.nativeEvent.layout.y + evento.nativeEvent.layout.height / 2)}
                                    style={[
                                      styles.labelCampoRuta,
                                      styles.labelCampoRutaOrigen,
                                      origen && styles.labelCampoRutaCompleto,
                                      rechazada && styles.textoRutaRechazado,
                                    ]}
                                  >
                                    {t('home.origin')}
                                  </Text>
                                  <View style={styles.textoOrigenFila}>
                                    <Animated.Text
                                      key={origen?.id ?? 'origen-vacio'}
                                      numberOfLines={2}
                                      style={[
                                        styles.textoCampoRuta,
                                        styles.textoOrigenTexto,
                                        !origen && styles.textoCampoRutaPlaceholder,
                                        rechazada && styles.textoRutaRechazado,
                                        origen && origenConfirmado && {
                                          opacity: progresoConfirmacionOrigen,
                                          transform: [{ scale: progresoConfirmacionOrigen.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
                                        },
                                      ]}
                                    >
                                      {origen?.etiqueta || (t('home.chooseOrigin').trim() || 'Elegí origen')}
                                    </Animated.Text>
                                  </View>
                                </Pressable>
                                {!origen && mostrarUbicacionRapida ? (
                                  <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={t('home.useCurrentLocation')}
                                    accessibilityHint={t('home.originLocationHint')}
                                    accessibilityState={{ disabled: usandoUbicacion, busy: usandoUbicacion }}
                                    disabled={usandoUbicacion}
                                    onPress={onUsarUbicacionActual}
                                    hitSlop={6}
                                    style={({ pressed }) => [
                                      styles.ubicacionRapida,
                                      usandoUbicacion && styles.botonDeshabilitado,
                                      pressed && !usandoUbicacion && styles.ubicacionRapidaPresionada,
                                    ]}
                                  >
                                    {usandoUbicacion
                                      ? <ActivityIndicator size="small" color={colors.primaryDark} />
                                      : <Icono nombre="navigation" tamano={18} color={colors.primaryDark} />}
                                  </Pressable>
                                ) : null}
                              </Animated.View>
          
                              <View style={styles.divisorRuta}>
                                <View style={styles.lineaDivisorRuta} />
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={t('home.swapRoute')}
                                  accessibilityHint={t('home.swapRouteHint')}
                                  hitSlop={4}
                                  onPress={onIntercambiar}
                                  style={({ pressed }) => [styles.botonIntercambiarFlotante, pressed && styles.botonIntercambiarPresionado]}
                                >
                                  <View style={styles.botonIntercambiarCirculo}>
                                    <Animated.View style={{ transform: [{ rotate: animacionIntercambio.interpolate({ inputRange: [0, 180], outputRange: ['0deg', '180deg'] }) }] }}>
                                      <ArrowUpDown size={18} color={colors.primaryDark} strokeWidth={2} />
                                    </Animated.View>
                                  </View>
                                </Pressable>
                              </View>
          
                              <Animated.View
                                onLayout={evento => actualizarMedida('destino', 'fila', evento.nativeEvent.layout.y)}
                                style={[
                                  styles.filaRuta,
                                  rechazada && styles.filaRutaRechazada,
                                  { transform: [{ translateX: animacionDestino }] },
                                ]}
                              >
                                <Animated.View
                                  pointerEvents="none"
                                  style={[
                                    styles.filaRutaDestinoActiva,
                                    StyleSheet.absoluteFill,
                                    { opacity: progresoDestinoActivado, zIndex: 0 },
                                  ]}
                                />
                                <View
                                  onLayout={evento => actualizarMedida('destino', 'contenido', evento.nativeEvent.layout.y)}
                                  style={styles.contenidoCampoRuta}
                                >
                                  <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={destino ? t('home.changeDestination').replace('{name}', destino.etiqueta) : t('home.chooseDestination')}
                                    onPress={onEditarDestino}
                                    style={estilosDestino.campoDestino}
                                  >
                                    <Text
                                      onLayout={evento => actualizarMedida('destino', 'etiqueta', evento.nativeEvent.layout.y + evento.nativeEvent.layout.height / 2)}
                                      style={[
                                        styles.labelCampoRuta,
                                        styles.labelCampoRutaDestino,
                                        rechazada && styles.textoRutaRechazado,
                                      ]}
                                    >
                                      {t('home.destination')}
                                    </Text>
                                    <View
                                      onLayout={evento => actualizarMedida('destino', 'valorContenedor', evento.nativeEvent.layout.y)}
                                      style={styles.textoDestinoFila}
                                    >
                                      <Animated.Text
                                        onLayout={evento => actualizarMedida('destino', 'valor', evento.nativeEvent.layout.y + evento.nativeEvent.layout.height / 2)}
                                        style={[
                                          styles.textoCampoRuta,
                                          !destino && styles.textoCampoRutaPlaceholder,
                                          rechazada && styles.textoRutaRechazado,
                                          destino && destinoConfirmado && {
                                            opacity: progresoConfirmacionDestino,
                                            transform: [{ scale: progresoConfirmacionDestino.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
                                          },
                                        ]}
                                        numberOfLines={2}
                                      >
                                        {destino?.etiqueta || (t('home.chooseDestination').trim() || 'Elegí destino')}
                                      </Animated.Text>
                                    </View>
                                  </Pressable>
                                </View>
                              </Animated.View>
                            </View>
    </View>
  );
}

const estilosDestino = StyleSheet.create({
  campoDestino: { flex: 1, minWidth: 0, justifyContent: 'center' },
});
