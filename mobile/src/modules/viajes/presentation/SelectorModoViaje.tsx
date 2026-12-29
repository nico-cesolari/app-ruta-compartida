// Archivo: mobile/src/modules/viajes/presentation/SelectorModoViaje.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  colors,
  dimensions,
  fontSize,
  radius,
  spacing,
} from '../../../core/theme/theme';
import { Icono, type NombreIcono } from '../../../presentation/components/Icono';
import { useIdioma } from '../../../presentation/context/IdiomaContext';

export type ModoViaje = 'pasajero' | 'conductor';

interface Props {
  rolesHabilitados: readonly ModoViaje[];
  modoActivo: ModoViaje;
  cargando?: boolean;
  onCambiar: (modo: ModoViaje) => void;
  onRolBloqueado?: (modo: ModoViaje) => void;
}

interface OpcionModo {
  modo: ModoViaje;
  titulo: string;
  icono: NombreIcono;
}

/** Selector de roles con cápsula exterior e indicador animado deslizante. */
export function SelectorModoViaje({
  rolesHabilitados,
  modoActivo,
  cargando = false,
  onCambiar,
  onRolBloqueado,
}: Props) {
  const { t } = useIdioma();
  const [anchoTrack, setAnchoTrack] = useState(0);
  const progreso = useRef(
    new Animated.Value(modoActivo === 'conductor' ? 1 : 0),
  ).current;

  const opciones: OpcionModo[] = [
    { modo: 'pasajero', titulo: t('roles.passenger'), icono: 'user' },
    { modo: 'conductor', titulo: t('roles.driver'), icono: 'car' },
  ];

  useEffect(() => {
    const animacion = Animated.timing(progreso, {
      toValue: modoActivo === 'conductor' ? 1 : 0,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });

    animacion.start();
    return () => animacion.stop();
  }, [modoActivo, progreso]);

  const seleccionar = (modo: ModoViaje) => {
    if (cargando) return;

    if (!rolesHabilitados.includes(modo)) {
      onRolBloqueado?.(modo);
      return;
    }

    if (modo !== modoActivo) onCambiar(modo);
  };

  const posicionIndicador = progreso.interpolate({
    inputRange: [0, 1],
    outputRange: [0, anchoTrack / 2],
  });

  const opacidadTextoActivo = (modo: ModoViaje) =>
    modo === 'pasajero'
      ? progreso.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 0],
        })
      : progreso;

  return (
    <View testID="selector-modo-viaje-grupo" style={styles.grupo}>
      <View
        testID="selector-modo-viaje-contenedor"
        style={styles.contenedor}
      >
        <View
          testID="selector-modo-viaje-track"
          onLayout={evento => {
            const nuevoAncho = evento.nativeEvent.layout.width;
            setAnchoTrack(actual =>
              Math.abs(actual - nuevoAncho) < 0.5 ? actual : nuevoAncho,
            );
          }}
          style={styles.track}
          accessibilityRole="tablist"
          accessibilityLabel={t('roles.modeLabel')}
        >
          {anchoTrack > 0 ? (
            <Animated.View
              pointerEvents="none"
              testID="selector-modo-viaje-pildora-activa"
              style={[
                styles.pildoraActiva,
                {
                  width: anchoTrack / 2,
                  transform: [{ translateX: posicionIndicador }],
                },
              ]}
            />
          ) : null}

          {opciones.map(opcion => {
            const habilitado = rolesHabilitados.includes(opcion.modo);
            const seleccionado = modoActivo === opcion.modo;
            const etiquetaVisible = opcion.titulo.replace(/^Modo\s+/i, '').trim();
            const tituloVisible = etiquetaVisible
              ? etiquetaVisible.charAt(0).toLocaleUpperCase('es-AR') + etiquetaVisible.slice(1)
              : opcion.titulo;

            return (
              <Pressable
                key={opcion.modo}
                testID={'selector-modo-' + opcion.modo}
                accessibilityRole="tab"
                accessibilityLabel={
                  habilitado
                    ? tituloVisible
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
                onPress={() => seleccionar(opcion.modo)}
                style={({ pressed }) => [
                  styles.opcion,
                  pressed && !cargando && styles.opcionPresionada,
                  cargando && styles.opcionCargando,
                ]}
              >
                <Icono
                  nombre={opcion.icono}
                  tamano={dimensions.roleSelectorIconSize}
                  color={seleccionado ? colors.onPrimary : colors.ink}
                />

                <View style={styles.textoApilado} accessible={false}>
                  <Text style={styles.textoBase}>{tituloVisible}</Text>
                  <Animated.Text
                    pointerEvents="none"
                    style={[
                      styles.textoActivo,
                      styles.textoSuperpuesto,
                      { opacity: opacidadTextoActivo(opcion.modo) },
                    ]}
                  >
                    {tituloVisible}
                  </Animated.Text>
                </View>

                {!habilitado ? (
                  <Icono
                    nombre="lock"
                    tamano={dimensions.roleSelectorIconSize}
                    color={seleccionado ? colors.onPrimary : colors.ink}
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
  grupo: {
    width: '100%',
    alignItems: 'stretch',
    marginBottom: spacing.md,
  },
  contenedor: {
    width: '100%',
    alignSelf: 'stretch',
    padding: 5,
    borderRadius: radius.pill,
    backgroundColor: '#EDE5DD',
    boxShadow: 'inset 0px 2px 5px rgba(90,50,20,0.14)',
  },
  track: {
    position: 'relative',
    minHeight: Math.max(dimensions.touchTarget, 48),
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 0,
    borderRadius: radius.pill,
    backgroundColor: '#E6E1DC',
    boxShadow: 'inset 0px 2px 4px rgba(60,40,25,0.10)',
  },
  pildoraActiva: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    boxShadow:
      '0px 5px 12px rgba(166,90,36,0.38), inset 0px 3px 5px rgba(255,255,255,0.35), ' +
      'inset 0px -4px 7px rgba(80,35,0,0.28)',
  },
  opcion: {
    minHeight: Math.max(dimensions.touchTarget, 48),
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
  opcionCargando: {
    opacity: 0.58,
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
    lineHeight: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  textoActivo: {
    color: colors.onPrimary,
    fontSize: fontSize.sm,
    lineHeight: 20,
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
