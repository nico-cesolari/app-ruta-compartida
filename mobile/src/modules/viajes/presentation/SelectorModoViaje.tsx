// Archivo: mobile/src/modules/viajes/presentation/SelectorModoViaje.tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import {
  colors,
  dimensions,
  fontSize,
  radius,
  shadow,
  spacing,
  typography,
} from '../../../core/theme/theme';

import { Icono } from '../../../presentation/components/Icono';
import { useIdioma } from '../../../presentation/context/IdiomaContext';

export type ModoViaje = 'pasajero' | 'conductor';

interface Props {
  rolesHabilitados: readonly ModoViaje[];
  modoActivo: ModoViaje;
  cargando?: boolean;
  onCambiar: (modo: ModoViaje) => void;
  onRolBloqueado?: (modo: ModoViaje) => void;
}

interface MarcoOpcion {
  x: number;
  width: number;
}

type MarcosOpciones = Partial<Record<ModoViaje, MarcoOpcion>>;

const DURACION_BORDE_DELANTERO = 300;
const DURACION_BORDE_TRASERO = 420;
const DEMORA_BORDE_TRASERO = 100;
const DURACION_COLOR_TEXTO = 300;

const CURVA_ESTIRA_Y_SIGUE = Easing.bezier(0.3, 1.3, 0.5, 1);

/** Selector de rol con indicador de bordes independientes y animación elástica. */
export function SelectorModoViaje({
  rolesHabilitados,
  modoActivo,
  cargando = false,
  onCambiar,
  onRolBloqueado,
}: Props) {
  const { t } = useIdioma();

  const [anchoTrack, setAnchoTrack] = useState(0);
  const [marcos, setMarcos] = useState<MarcosOpciones>({});
  const [indicadorListo, setIndicadorListo] = useState(false);

  const anchoTrackAnterior = useRef<number | null>(null);
  const geometriaAnterior = useRef<string | null>(null);
  const modoAnterior = useRef<ModoViaje>(modoActivo);

  const bordeIzquierdo = useRef(new Animated.Value(0)).current;
  const bordeDerecho = useRef(new Animated.Value(0)).current;

  const presion = useRef(new Animated.Value(0)).current;
  const inflar = (valor: number) =>
    Animated.spring(presion, { toValue: valor, speed: 30, bounciness: 10, useNativeDriver: false }).start();
  const progresoTextoPasajero = useRef(
    new Animated.Value(modoActivo === 'pasajero' ? 1 : 0),
  ).current;

  const progresoTextoConductor = useRef(
    new Animated.Value(modoActivo === 'conductor' ? 1 : 0),
  ).current;

  const progresoPasajero = progresoTextoPasajero.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const progresoConductor = progresoTextoConductor.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const opciones: {
    modo: ModoViaje;
    titulo: string;
    icono: 'user' | 'car';
  }[] = [
    {
      modo: 'pasajero',
      titulo: t('roles.passenger'),
      icono: 'user',
    },
    {
      modo: 'conductor',
      titulo: t('roles.driver'),
      icono: 'car',
    },
  ];

  const framePasajero = marcos.pasajero;
  const frameConductor = marcos.conductor;

  const medicionCompleta = Boolean(
    anchoTrack > 0 &&
    framePasajero?.width &&
    frameConductor?.width,
  );

  const registrarAnchoTrack = useCallback(
    (evento: LayoutChangeEvent) => {
      const nuevoAncho = evento.nativeEvent.layout.width;
      const anterior = anchoTrackAnterior.current;

      if (anterior !== null && Math.abs(anterior - nuevoAncho) > 0.5) {
        bordeIzquierdo.stopAnimation();
        bordeDerecho.stopAnimation();
        progresoTextoPasajero.stopAnimation();
        progresoTextoConductor.stopAnimation();

        setMarcos({});
        setIndicadorListo(false);
      }

      anchoTrackAnterior.current = nuevoAncho;

      setAnchoTrack(actual =>
        Math.abs(actual - nuevoAncho) < 0.5 ? actual : nuevoAncho,
      );
    },
    [
      bordeIzquierdo,
      bordeDerecho,
      progresoTextoPasajero,
      progresoTextoConductor,
    ],
  );

  const registrarMarco = useCallback(
    (modo: ModoViaje, evento: LayoutChangeEvent) => {
      const { x, width } = evento.nativeEvent.layout;

      setMarcos(actuales => {
        const anterior = actuales[modo];

        if (
          anterior &&
          Math.abs(anterior.x - x) < 0.5 &&
          Math.abs(anterior.width - width) < 0.5
        ) {
          return actuales;
        }

        return {
          ...actuales,
          [modo]: { x, width },
        };
      });
    },
    [],
  );

  useEffect(() => {
    if (!medicionCompleta || !framePasajero || !frameConductor) return;

    const geometria = [
      anchoTrack,
      framePasajero.x,
      framePasajero.width,
      frameConductor.x,
      frameConductor.width,
    ]
      .map(valor => valor.toFixed(2))
      .join(':');

    const marcoActivo =
      modoActivo === 'pasajero' ? framePasajero : frameConductor;

    const destinoIzquierdo = marcoActivo.x;

    const destinoDerecho = Math.max(
      0,
      anchoTrack - (marcoActivo.x + marcoActivo.width),
    );

    // Montaje, rotación o cambio de tamaño:
    // se establece la geometría directamente, sin animación.
    if (
      !indicadorListo ||
      geometriaAnterior.current !== geometria
    ) {
      bordeIzquierdo.stopAnimation();
      bordeDerecho.stopAnimation();
      progresoTextoPasajero.stopAnimation();
      progresoTextoConductor.stopAnimation();

      bordeIzquierdo.setValue(destinoIzquierdo);
      bordeDerecho.setValue(destinoDerecho);

      progresoTextoPasajero.setValue(
        modoActivo === 'pasajero' ? 1 : 0,
      );

      progresoTextoConductor.setValue(
        modoActivo === 'conductor' ? 1 : 0,
      );

      geometriaAnterior.current = geometria;
      modoAnterior.current = modoActivo;

      setIndicadorListo(true);
      return;
    }

    if (modoAnterior.current === modoActivo) return;

    const indiceAnterior = modoAnterior.current === 'pasajero' ? 0 : 1;
    const indiceNuevo = modoActivo === 'pasajero' ? 0 : 1;

    const seMueveDerecha = indiceNuevo > indiceAnterior;

    modoAnterior.current = modoActivo;

    bordeIzquierdo.stopAnimation();
    bordeDerecho.stopAnimation();
    progresoTextoPasajero.stopAnimation();
    progresoTextoConductor.stopAnimation();

    // El borde delantero llega primero.
    // El borde trasero lo sigue con retraso.
    const animacionIzquierda = Animated.timing(bordeIzquierdo, {
      toValue: destinoIzquierdo,
      duration: seMueveDerecha
        ? DURACION_BORDE_TRASERO
        : DURACION_BORDE_DELANTERO,
      delay: seMueveDerecha ? DEMORA_BORDE_TRASERO : 0,
      easing: CURVA_ESTIRA_Y_SIGUE,
      useNativeDriver: false,
    });

    const animacionDerecha = Animated.timing(bordeDerecho, {
      toValue: destinoDerecho,
      duration: seMueveDerecha
        ? DURACION_BORDE_DELANTERO
        : DURACION_BORDE_TRASERO,
      delay: seMueveDerecha ? 0 : DEMORA_BORDE_TRASERO,
      easing: CURVA_ESTIRA_Y_SIGUE,
      useNativeDriver: false,
    });

    // El color de los dos rótulos cambia durante los mismos 300 ms.
    const animacionTextoPasajero = Animated.timing(
      progresoTextoPasajero,
      {
        toValue: modoActivo === 'pasajero' ? 1 : 0,
        duration: DURACION_COLOR_TEXTO,
        easing: Easing.linear,
        useNativeDriver: true,
      },
    );

    const animacionTextoConductor = Animated.timing(
      progresoTextoConductor,
      {
        toValue: modoActivo === 'conductor' ? 1 : 0,
        duration: DURACION_COLOR_TEXTO,
        easing: Easing.linear,
        useNativeDriver: true,
      },
    );

    Animated.parallel([
      animacionIzquierda,
      animacionDerecha,
      animacionTextoPasajero,
      animacionTextoConductor,
    ]).start();
  }, [
    anchoTrack,
    marcos,
    medicionCompleta,
    framePasajero,
    frameConductor,
    modoActivo,
    indicadorListo,
    bordeIzquierdo,
    bordeDerecho,
    progresoTextoPasajero,
    progresoTextoConductor,
  ]);

  const seleccionar = (modo: ModoViaje) => {
    if (cargando) return;

    if (!rolesHabilitados.includes(modo)) {
      onRolBloqueado?.(modo);
      return;
    }

    if (modo === modoActivo) return;
    onCambiar(modo);
  };

  return (
    <View
      testID="selector-modo-viaje-grupo"
      style={styles.grupo}
    >
      <View
        style={styles.contenedor}
        accessibilityRole="tablist"
        accessibilityLabel={t('roles.modeLabel')}
      >
        <View
          onLayout={registrarAnchoTrack}
          style={styles.track}
        >
          {medicionCompleta ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.pildoraActiva,
                {
                  left: bordeIzquierdo,
                  right: bordeDerecho,
                  opacity: indicadorListo ? 1 : 0,
                  transform: [{ scale: presion.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
                },
              ]}
            />
          ) : null}

          {opciones.map(opcion => {
            const habilitado = rolesHabilitados.includes(opcion.modo);
            const seleccionado = modoActivo === opcion.modo;

            const etiquetaVisible = opcion.titulo.replace(/^Modo\s+/i, '');

            const tituloVisible =
              etiquetaVisible.charAt(0).toLocaleUpperCase('es-AR') +
              etiquetaVisible.slice(1);

            const progreso =
              opcion.modo === 'pasajero'
                ? progresoPasajero
                : progresoConductor;

            return (
              <Pressable
                key={opcion.modo}
                onLayout={evento => registrarMarco(opcion.modo, evento)}
                accessibilityRole="tab"
                accessibilityLabel={
                  habilitado
                    ? opcion.titulo
                    : t('roles.driverLockedLabel')
                }
                accessibilityHint={
                  habilitado
                    ? opcion.modo === 'pasajero'
                      ? t('roles.switchPassengerHint')
                      : t('roles.switchDriverHint')
                    : t('roles.driverLockedHint')
                }
                accessibilityState={{
                  selected: seleccionado,
                  disabled: cargando,
                }}
                disabled={cargando}
                hitSlop={4}
                onPressIn={() => { inflar(1); seleccionar(opcion.modo); }}
                onPressOut={() => inflar(0)}
                style={({ pressed }) => [
                  styles.opcion,
                  pressed &&
                    !cargando &&
                    styles.opcionPresionada,
                ]}
              >
                <Icono
                  nombre={opcion.icono}
                  tamano={dimensions.roleSelectorIconSize}
                  color={
                    seleccionado
                      ? colors.onPrimary
                      : colors.ink
                  }
                />

                <View
                  style={styles.textoApilado}
                  accessible={false}
                >
                  <Text style={styles.textoBase}>
                    {tituloVisible}
                  </Text>

                  <Animated.Text
                    pointerEvents="none"
                    style={[
                      styles.textoActivo,
                      styles.textoSuperpuesto,
                      { opacity: progreso },
                    ]}
                  >
                    {tituloVisible}
                  </Animated.Text>
                </View>

                {!habilitado ? (
                  <Icono
                    nombre="lock"
                    tamano={dimensions.roleSelectorIconSize}
                    color={
                      seleccionado
                        ? colors.onPrimary
                        : colors.ink
                    }
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grupo: { width: '100%', alignItems: 'stretch', marginBottom: 0 },

  contenedor: {
    width: '100%',
    alignSelf: 'stretch',
    padding: 5,
    borderRadius: radius.pill,
    backgroundColor: '#EDE5DD',
    boxShadow: 'inset 0px 2px 5px rgba(90,50,20,0.14)',
  },
  fondos: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, flexDirection: 'row', gap: spacing.sm },
  fondoBoton: {
    flex: 1,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    boxShadow: '0px 2px 6px rgba(60,40,25,0.14), inset 0px 2px 3px rgba(255,255,255,0.9)',
  },
  pildoraActiva: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    boxShadow:
      '0px 5px 12px rgba(166,90,36,0.38), inset 0px 3px 5px rgba(255,255,255,0.35), ' +
      'inset 0px -4px 7px rgba(80,35,0,0.28)',
  },
  track: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 0, // cada opción ocupa justo la mitad
    borderRadius: radius.pill,
    backgroundColor: '#E6E1DC', // gris cálido: opción apagada
    boxShadow: 'inset 0px 2px 4px rgba(60,40,25,0.10)',
  },

  opcion: {
    minHeight: dimensions.touchTarget,
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: 'transparent',
    zIndex: 1,
  },

  opcionPresionada: {
    opacity: 0.78,
  },

  textoApilado: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 1,
  },

  textoBase: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    lineHeight: typography.caption.lineHeight,
    fontWeight: '700',
    textAlign: 'center',
  },

  textoActivo: {
    color: colors.onPrimary,
    fontSize: fontSize.sm,
    lineHeight: typography.caption.lineHeight,
    fontWeight: '700',
    textAlign: 'center',
  },

  textoSuperpuesto: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
});
