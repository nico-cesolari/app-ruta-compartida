// Archivo: mobile/src/presentation/components/ControlSegmentadoAnimado.tsx
/** Presenta opciones segmentadas con una transición animada entre selecciones. */
import React, { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, dimensions, radius, spacing } from '../../core/theme/theme';

export interface OpcionSegmentada<T extends string> {
  value: T;
  label: string;
  accessibilityLabel?: string;
  disabled?: boolean;
}

interface Props<T extends string> {
  options: readonly OpcionSegmentada<T>[];
  value: T;
  onChange: (value: T) => void;
  children: ReactNode;
  accessibilityLabel?: string;
  containerStyle?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  /** Si es true, distribuye el espacio sobrante entre las opciones; los anchos siguen respetando el texto. */
  fillWidth?: boolean;
}

interface Frame {
  x: number;
  width: number;
}

interface OpacidadesTexto {
  activa: Animated.Value;
  inactiva: Animated.Value;
}

const DURACION_TEXTO = 200;
const DURACION_CONTENIDO = 250;
const DESPLAZAMIENTO_CONTENIDO = 22;

/** Mantiene una píldora única y mide cada opción para adaptar su posición y ancho. */
export function ControlSegmentadoAnimado<T extends string>({
  options,
  value,
  onChange,
  children,
  accessibilityLabel = 'Opciones',
  containerStyle,
  contentStyle,
  fillWidth = true,
}: Props<T>) {
  const [frames, setFrames] = useState<Record<string, Frame>>({});
  const [reducirMovimiento, setReducirMovimiento] = useState(false);
  const [desplazamientoPildora] = useState(() => new Animated.Value(0));
  const [escalaAnchoPildora] = useState(() => new Animated.Value(1));
  const [escalaPresion] = useState(() => new Animated.Value(1));
  const [opacidadPildora] = useState(() => new Animated.Value(1));
  const [opacidadContenido] = useState(() => new Animated.Value(1));
  const [desplazamientoContenido] = useState(() => new Animated.Value(0));
  const anteriorValor = useRef(value);
  const anteriorIndice = useRef(Math.max(0, options.findIndex(opcion => opcion.value === value)));
  const indicadorInicializado = useRef(false);
  const valoresOpciones = options.map(opcion => opcion.value);
  const claveOpciones = valoresOpciones.join('\u0000');
  const opcionesAnimables = useMemo(() => claveOpciones ? claveOpciones.split('\u0000') : [], [claveOpciones]);
  const opacidadesTexto = useMemo(() => new Map<string, OpacidadesTexto>(opcionesAnimables.map(valor => [valor, {
    activa: new Animated.Value(0),
    inactiva: new Animated.Value(1),
  }] as const)), [opcionesAnimables]);
  const indiceSeleccionado = Math.max(0, options.findIndex(opcion => opcion.value === value));
  const opcionBase = options[0];
  const frameBase = opcionBase ? frames[opcionBase.value] : undefined;
  const frameActivo = frames[value];

  // Cada pestaña mantiene dos capas de texto. La capa bold oculta reserva el ancho máximo del rótulo.
  const obtenerOpacidades = useCallback((opcion: OpcionSegmentada<T>): OpacidadesTexto => {
    const opacidades = opacidadesTexto.get(opcion.value);
    if (!opacidades) throw new Error('No se inicializaron las animaciones de la opción ' + opcion.value + '.');
    return opacidades;
  }, [opacidadesTexto]);

  const registrarFrame = useCallback((valor: T, evento: LayoutChangeEvent) => {
    const { x, width } = evento.nativeEvent.layout;
    setFrames(actuales => {
      const anterior = actuales[valor];
      if (anterior && Math.abs(anterior.x - x) < 0.5 && Math.abs(anterior.width - width) < 0.5) {
        return actuales;
      }
      return { ...actuales, [valor]: { x, width } };
    });
  }, []);

  useEffect(() => {
    let vigente = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(valor => { if (vigente) setReducirMovimiento(valor); })
      .catch(() => { if (vigente) setReducirMovimiento(false); });
    const suscripcion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducirMovimiento);
    return () => {
      vigente = false;
      suscripcion.remove();
    };
  }, []);

  useEffect(() => {
    if (!frameBase || !frameActivo || frameBase.width <= 0) return;

    // Escalar desde el centro conserva el ancho dinámico sin animar propiedades de layout.
    const destinoX = frameActivo.x + frameActivo.width / 2 - (frameBase.x + frameBase.width / 2);
    const destinoEscala = frameActivo.width / frameBase.width;
    const cambioSeleccion = anteriorValor.current !== value;

    if (!indicadorInicializado.current) {
      desplazamientoPildora.setValue(destinoX);
      escalaAnchoPildora.setValue(destinoEscala);
      opacidadPildora.setValue(1);
      opacidadContenido.setValue(1);
      opcionesAnimables.forEach(valor => {
        const opacidades = opacidadesTexto.get(valor);
        if (!opacidades) return;
        const activa = valor === value;
        opacidades.activa.setValue(activa ? 1 : 0);
        opacidades.inactiva.setValue(activa ? 0 : 1);
      });
      indicadorInicializado.current = true;
      anteriorValor.current = value;
      anteriorIndice.current = indiceSeleccionado;
      return;
    }

    // Si cambió la geometría por rotación o tamaño de pantalla, recoloca el indicador sin saltos.
    if (!cambioSeleccion) {
      desplazamientoPildora.setValue(destinoX);
      escalaAnchoPildora.setValue(destinoEscala);
      anteriorIndice.current = indiceSeleccionado;
      return;
    }

    const indiceAnterior = anteriorIndice.current;
    anteriorValor.current = value;
    anteriorIndice.current = indiceSeleccionado;

    desplazamientoPildora.stopAnimation();
    escalaAnchoPildora.stopAnimation();
    opacidadPildora.stopAnimation();
    opacidadContenido.stopAnimation();
    desplazamientoContenido.stopAnimation();

    void Haptics.selectionAsync().catch(() => undefined);

    // Actualiza solo el texto anterior y el nuevo; las demás opciones permanecen estables.
    const animacionesTexto: Animated.CompositeAnimation[] = [];
    opcionesAnimables.forEach(valor => {
      const opacidades = opacidadesTexto.get(valor);
      if (!opacidades) return;
      const activa = valor === value;
      animacionesTexto.push(
        Animated.timing(opacidades.activa, {
          toValue: activa ? 1 : 0,
          duration: DURACION_TEXTO,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacidades.inactiva, {
          toValue: activa ? 0 : 1,
          duration: DURACION_TEXTO,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      );
    });

    if (reducirMovimiento) {
      // Reduce Motion: cambia de posición sin recorrido y aplica únicamente un fade.
      desplazamientoPildora.setValue(destinoX);
      escalaAnchoPildora.setValue(destinoEscala);
      opacidadPildora.setValue(0);
      opacidadContenido.setValue(0);
      desplazamientoContenido.setValue(0);
      escalaPresion.setValue(1);

      Animated.parallel([
        Animated.timing(opacidadPildora, {
          toValue: 1,
          duration: 150,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.parallel(animacionesTexto),
        Animated.timing(opacidadContenido, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
      return;
    }

    opacidadPildora.setValue(1);
    opacidadContenido.setValue(0);
    desplazamientoContenido.setValue(
      indiceSeleccionado > indiceAnterior
        ? DESPLAZAMIENTO_CONTENIDO
        : -DESPLAZAMIENTO_CONTENIDO,
    );

    Animated.parallel([
      Animated.spring(desplazamientoPildora, {
        toValue: destinoX,
        stiffness: 320,
        damping: 28,
        mass: 0.7,
        useNativeDriver: true,
      }),
      Animated.spring(escalaAnchoPildora, {
        toValue: destinoEscala,
        stiffness: 320,
        damping: 28,
        mass: 0.7,
        useNativeDriver: true,
      }),
      Animated.parallel(animacionesTexto),
      Animated.parallel([
        Animated.timing(opacidadContenido, {
          toValue: 1,
          duration: DURACION_CONTENIDO,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(desplazamientoContenido, {
          toValue: 0,
          duration: DURACION_CONTENIDO,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [
    value,
    indiceSeleccionado,
    frameBase,
    frameActivo,
    reducirMovimiento,
    opcionesAnimables,
    opacidadesTexto,
    desplazamientoPildora,
    escalaAnchoPildora,
    opacidadPildora,
    opacidadContenido,
    desplazamientoContenido,
    escalaPresion,
  ]);

  const presionar = useCallback(() => {
    if (reducirMovimiento) return;
    escalaPresion.stopAnimation();
    Animated.spring(escalaPresion, {
      toValue: 0.97,
      stiffness: 360,
      damping: 24,
      mass: 0.6,
      useNativeDriver: true,
    }).start();
  }, [reducirMovimiento, escalaPresion]);

  const soltar = useCallback(() => {
    if (reducirMovimiento) {
      escalaPresion.setValue(1);
      return;
    }
    escalaPresion.stopAnimation();
    Animated.spring(escalaPresion, {
      toValue: 1,
      stiffness: 360,
      damping: 25,
      mass: 0.6,
      useNativeDriver: true,
    }).start();
  }, [reducirMovimiento, escalaPresion]);

  if (!options.length) return <View style={containerStyle}>{children}</View>;

  return (
    <View style={containerStyle}>
      <View
        style={[styles.control, fillWidth ? styles.controlAnchoCompleto : styles.controlAnchoNatural]}
        accessibilityRole="tablist"
        accessibilityLabel={accessibilityLabel}
      >
        {frameBase ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pildoraExterior,
              {
                left: frameBase.x,
                width: frameBase.width,
                opacity: opacidadPildora,
                transform: [
                  { translateX: desplazamientoPildora },
                  { scale: escalaPresion },
                ],
              },
            ]}
          >
            <Animated.View
              style={[
                styles.pildoraInterior,
                { transform: [{ scaleX: escalaAnchoPildora }] },
              ]}
            />
          </Animated.View>
        ) : null}

        {options.map(opcion => {
          const texto = obtenerOpacidades(opcion);
          return (
            <Pressable
              key={opcion.value}
              onLayout={evento => registrarFrame(opcion.value, evento)}
              accessibilityRole="tab"
              accessibilityLabel={opcion.accessibilityLabel ?? opcion.label}
              accessibilityState={{
                selected: value === opcion.value,
                disabled: Boolean(opcion.disabled),
              }}
              disabled={opcion.disabled}
              onPress={() => {
                if (opcion.value !== value) onChange(opcion.value);
              }}
              onPressIn={presionar}
              onPressOut={soltar}
              style={[
                styles.opcion,
                fillWidth ? styles.opcionExpandible : styles.opcionNatural,
              ]}
            >
              <View style={styles.textoApilado} accessible={false}>
                <Text style={[styles.texto, styles.textoActivo, styles.reservaTexto]}>{opcion.label}</Text>
                <Animated.Text
                  pointerEvents="none"
                  style={[styles.texto, styles.textoInactivo, styles.textoSuperpuesto, { opacity: texto.inactiva }]}
                >
                  {opcion.label}
                </Animated.Text>
                <Animated.Text
                  pointerEvents="none"
                  style={[styles.texto, styles.textoActivo, styles.textoSuperpuesto, { opacity: texto.activa }]}
                >
                  {opcion.label}
                </Animated.Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Animated.View
        style={[
          styles.contenido,
          contentStyle,
          {
            opacity: opacidadContenido,
            transform: [{ translateX: desplazamientoContenido }],
          },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  control: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.xs,
    padding: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  controlAnchoCompleto: { width: '100%' },
  controlAnchoNatural: { alignSelf: 'flex-start' },
  pildoraExterior: {
    position: 'absolute',
    top: spacing.xs,
    bottom: spacing.xs,
    zIndex: 0,
  },
  pildoraInterior: {
    flex: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    shadowColor: colors.primaryDark,
    shadowOpacity: 0.055,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  opcion: {
    minHeight: dimensions.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'transparent',
    zIndex: 1,
  },
  opcionExpandible: { flexGrow: 1, flexShrink: 0 },
  opcionNatural: { flexGrow: 0, flexShrink: 0 },
  textoApilado: { position: 'relative', justifyContent: 'center', alignItems: 'center' },
  texto: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
    textAlign: 'center',
  },
  textoInactivo: { color: colors.textMuted, fontWeight: '700' },
  textoActivo: { color: colors.primaryDark, fontWeight: '700' },
  reservaTexto: { opacity: 0 },
  textoSuperpuesto: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    minHeight: 18,
  },
  contenido: { width: '100%' },
});
