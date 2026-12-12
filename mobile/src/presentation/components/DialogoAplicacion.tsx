// Archivo: mobile/src/presentation/components/DialogoAplicacion.tsx
/** Muestra confirmaciones y mensajes con el estilo común de la aplicación. */
// Diálogo de la aplicación: confirmaciones y mensajes coherentes en iOS y Android.
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { dimensions, fontSize, radius, shadow, spacing, typography } from '../../core/theme/theme';
import { useTema } from '../context/TemaContext';
import { Icono, type NombreIcono } from './Icono';

export type TipoDialogoAplicacion =
  | 'informacion'
  | 'exito'
  | 'error'
  | 'advertencia'
  | 'confirmacion'
  | 'peligro';

interface Props {
  visible: boolean;
  titulo: string;
  mensaje: string;
  tipo?: TipoDialogoAplicacion;
  textoConfirmar?: string;
  textoCancelar?: string;
  onConfirmar: () => void;
  onCancelar?: () => void;
  cargando?: boolean;
}

const ICONOS: Record<TipoDialogoAplicacion, NombreIcono> = {
  informacion: 'info',
  exito: 'check-circle',
  error: 'alert-circle',
  advertencia: 'alert-triangle',
  confirmacion: 'help-circle',
  peligro: 'log-out',
};

/** Presenta mensajes y confirmaciones sin depender de los diálogos nativos del sistema. */
export function DialogoAplicacion({
  visible,
  titulo,
  mensaje,
  tipo = 'informacion',
  textoConfirmar = 'Entendido',
  textoCancelar = 'Cancelar',
  onConfirmar,
  onCancelar,
  cargando = false,
}: Props) {
  const { palette, oscuro } = useTema();
  const tono = tipo === 'exito'
    ? palette.success
    : tipo === 'advertencia'
      ? palette.warning
      : tipo === 'error' || tipo === 'peligro'
        ? palette.danger
        : palette.primary;
  const fondoIcono = tipo === 'exito'
    ? palette.successBg
    : tipo === 'advertencia'
      ? palette.warningBg
      : tipo === 'error' || tipo === 'peligro'
        ? palette.dangerBg
        : palette.primarySoft;
  const destructivo = tipo === 'peligro';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (cargando) return;
        (onCancelar ?? onConfirmar)();
      }}
    >
      <View style={styles.capa}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar diálogo"
          accessibilityState={{ disabled: cargando || !onCancelar }}
          disabled={cargando || !onCancelar}
          onPress={onCancelar}
          style={[StyleSheet.absoluteFill, { backgroundColor: oscuro ? 'rgba(0,0,0,0.68)' : 'rgba(23,32,51,0.48)' }]}
        />
        <View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={[styles.tarjeta, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <View style={[styles.iconoContenedor, { backgroundColor: fondoIcono }]}>
            <Icono nombre={ICONOS[tipo]} tamano={25} color={tono} />
          </View>
          <Text style={[styles.titulo, { color: palette.ink }]}>{titulo}</Text>
          <Text style={[styles.mensaje, { color: palette.text }]}>{mensaje}</Text>

          <View style={styles.acciones}>
            {onCancelar && textoCancelar ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={textoCancelar}
                accessibilityState={{ disabled: cargando }}
                disabled={cargando}
                onPress={onCancelar}
                style={({ pressed }) => [
                  styles.boton,
                  styles.botonSecundario,
                  { backgroundColor: palette.primarySoft },
                  pressed && styles.presionado,
                  cargando && styles.deshabilitado,
                ]}
              >
                <Text style={[styles.textoSecundario, { color: palette.text }]}>
                  {textoCancelar}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={cargando ? 'Procesando' : textoConfirmar}
              accessibilityState={{ disabled: cargando, busy: cargando }}
              disabled={cargando}
              onPress={onConfirmar}
              style={({ pressed }) => [
                styles.boton,
                { backgroundColor: destructivo ? palette.danger : palette.primaryAction },
                pressed && styles.presionado,
                cargando && styles.deshabilitado,
              ]}
            >
              {cargando ? (
                <ActivityIndicator color={palette.onPrimary} size="small" />
              ) : null}
              <Text
                style={[
                  styles.textoPrincipal,
                  { color: palette.onPrimary },
                ]}
              >
                {cargando ? 'Procesando…' : textoConfirmar}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  capa: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  tarjeta: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    borderRadius: radius.lg,
    ...shadow.raised,
  },
  iconoContenedor: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    marginBottom: spacing.md,
  },
  titulo: {
    ...typography.title,
    textAlign: 'center',
  },
  mensaje: {
    ...typography.body,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  acciones: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  boton: {
    flex: 1,
    minWidth: 0,
    minHeight: dimensions.buttonCompactHeight,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  botonSecundario: {
    backgroundColor: 'transparent',
  },
  textoPrincipal: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    textAlign: 'center',
  },
  textoSecundario: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    textAlign: 'center',
  },
  presionado: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  deshabilitado: { opacity: 0.6 },
});
