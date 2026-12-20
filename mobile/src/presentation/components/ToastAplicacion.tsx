
// Archivo: mobile/src/presentation/components/ToastAplicacion.tsx
/** Toast reutilizable para avisos, éxitos y errores. */
import React, { useEffect, useMemo } from 'react';
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, typography } from '../../core/theme/theme';
import { Icono } from './Icono';

export type VarianteToast = 'aviso' | 'exito' | 'error';

export interface AccionToastAplicacion {
  etiqueta: string;
  onPress: () => void;
}

export interface OpcionesToastAplicacion {
  variante: VarianteToast;
  mensaje: string;
  titulo?: string;
  accion?: AccionToastAplicacion;
  duracionMs?: number;
}

interface Props extends OpcionesToastAplicacion {
  visible: boolean;
  onOcultar: () => void;
  dentroAreaSegura?: boolean;
}

export function ToastAplicacion({
  visible,
  variante,
  titulo,
  mensaje,
  accion,
  duracionMs,
  onOcultar,
  dentroAreaSegura = false,
}: Props) {
  const insets = useSafeAreaInsets();

  const duracion = Math.max(
    variante === 'aviso' || accion ? 8000 : 2800,
    duracionMs ?? 0,
  );

  useEffect(() => {
    if (!visible) return undefined;

    const temporizador = setTimeout(onOcultar, duracion);
    return () => clearTimeout(temporizador);
  }, [visible, duracion, onOcultar]);

  const panResponder = useMemo(
    () => PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_evento, gesto) => (
        Math.max(Math.abs(gesto.dx), Math.abs(gesto.dy)) > 10
      ),
      onPanResponderRelease: (_evento, gesto) => {
        if (Math.max(Math.abs(gesto.dx), Math.abs(gesto.dy)) > 44) {
          onOcultar();
        }
      },
    }),
    [onOcultar],
  );

  if (!visible) return null;

  const ejecutarAccion = () => {
    onOcultar();
    accion?.onPress();
  };

  return (
    <View
      {...panResponder.panHandlers}
      accessibilityRole={variante === 'aviso' ? 'alert' : 'status'}
      accessibilityLiveRegion="polite"
      style={[
        styles.contenedor,
        {
          bottom: dentroAreaSegura
            ? 32
            : Math.max(32, insets.bottom + 32),
        },
      ]}
    >
      {/* Columna 1: exclusivamente el ícono. */}
      {variante === 'aviso' ? (
        <Svg
          width={22}
          height={22}
          viewBox="0 0 24 24"
          style={styles.iconoAviso}
        >
          <Path
            d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
            fill="none"
            stroke="#F5B971"
            strokeWidth={2.3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M12 9v4m0 4h.01"
            fill="none"
            stroke="#F5B971"
            strokeWidth={2.3}
            strokeLinecap="round"
          />
        </Svg>
      ) : (
        <View
          style={[
            styles.iconoSimple,
            variante === 'exito'
              ? styles.iconoExito
              : styles.iconoError,
          ]}
        >
          <Icono
            nombre={variante === 'exito' ? 'check' : 'alert-circle'}
            tamano={17}
            color={variante === 'exito' ? colors.success : '#FCA5A5'}
          />
        </View>
      )}

      {/* Columna 2: todos los textos comparten el mismo borde izquierdo. */}
      <View style={styles.columna}>
        {titulo ? (
          <Text style={styles.titulo}>{titulo}</Text>
        ) : null}

        <Text style={titulo ? styles.detalle : styles.mensajeSimple}>
          {mensaje}
        </Text>

        {accion ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={accion.etiqueta}
            accessibilityHint="Abre la lista de tus viajes."
            onPress={ejecutarAccion}
            style={({ pressed }) => [
              styles.botonAccion,
              pressed && styles.botonAccionPresionado,
            ]}
          >
            <Text style={styles.textoAccion}>{accion.etiqueta}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 1000,
    elevation: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: '#1A1F44',
    shadowColor: '#1A1F44',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  iconoAviso: {
    width: 22,
    height: 22,
    marginTop: -1,
    flexShrink: 0,
  },
  iconoSimple: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconoExito: {
    backgroundColor: colors.successBg,
  },
  iconoError: {
    backgroundColor: 'rgba(252, 165, 165, 0.14)',
  },
  columna: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'column',
  },
  titulo: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  detalle: {
    marginTop: 2,
    color: '#C9CEE6',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
  },
  mensajeSimple: {
    flex: 1,
    color: colors.background,
    ...typography.label,
  },
  botonAccion: {
    minHeight: 44,
    paddingVertical: 12,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    marginTop: -8,
    marginBottom: -12,
  },
  botonAccionPresionado: {
    opacity: 0.72,
  },
  textoAccion: {
    color: '#9DB8FF',
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '800',
    textDecorationLine: 'none',
  },
});
