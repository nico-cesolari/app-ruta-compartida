// Archivo: mobile/src/presentation/components/PanelConfirmacionAccion.tsx
/**
 * Panel inferior de confirmación para acciones sensibles.
 * Reutilizable para cancelaciones, eliminación y otras operaciones destructivas.
 */
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, reservationColors, shadow, spacing } from '../../core/theme/theme';
import { BotonAccion } from './BotonAccion';
import { Icono, type NombreIcono } from './Icono';
import { HojaInferior } from './HojaInferior';

interface PanelConfirmacionAccionProps {
  visible: boolean;
  titulo: string;
  mensaje: string;
  textoConfirmar: string;
  textoCancelar?: string;
  icono?: NombreIcono;
  cargando?: boolean;
  error?: string | null;
  onConfirmar: () => void | Promise<void>;
  onCancelar: () => void;
}

/** Hoja accesible con una acción destructiva explícita y salida segura. */
export function PanelConfirmacionAccion({
  visible,
  titulo,
  mensaje,
  textoConfirmar,
  textoCancelar = 'Volver',
  icono = 'alert-triangle',
  cargando = false,
  error,
  onConfirmar,
  onCancelar,
}: PanelConfirmacionAccionProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => { if (!cargando) onCancelar(); }}
    >
      <View style={styles.fondo}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar confirmación"
          accessibilityState={{ disabled: cargando }}
          disabled={cargando}
          onPress={onCancelar}
          style={StyleSheet.absoluteFill}
        />
        <HojaInferior visible={visible} onCerrar={() => { if (!cargando) onCancelar(); }} cerrarAlArrastrar={!cargando} style={styles.panel} accessibilityViewIsModal>
          <View style={styles.encabezado}>
            <View style={styles.iconoMarco}>
              <Icono nombre={icono} tamano={24} color={colors.danger} />
            </View>
            <View style={styles.textos}>
              <Text accessibilityRole="header" style={styles.titulo}>{titulo}</Text>
              <Text style={styles.mensaje}>{mensaje}</Text>
            </View>
          </View>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <BotonAccion
            label={cargando ? 'Procesando…' : textoConfirmar}
            variante="peligro"
            disabled={cargando}
            onPress={() => { void onConfirmar(); }}
            style={styles.boton}
          />
          <BotonAccion
            label={textoCancelar}
            variante="contorno"
            disabled={cargando}
            onPress={onCancelar}
            style={styles.botonSecundario}
          />
        </HojaInferior>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(20, 33, 61, 0.46)',
  },
  panel: {
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: colors.sheetBackground,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    ...shadow.raised,
  },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  iconoMarco: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textos: { flex: 1, minWidth: 0 },
  titulo: { color: colors.ink, fontSize: 20, lineHeight: 26, fontWeight: '700' },
  mensaje: { color: colors.textMuted, fontSize: 14, lineHeight: 21, marginTop: 5 },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19, marginBottom: spacing.sm },
  boton: { marginTop: spacing.xs, backgroundColor: colors.dangerBg, borderWidth: 0, borderColor: 'transparent', shadowOpacity: 0, elevation: 0 },
  botonSecundario: { marginTop: spacing.sm, backgroundColor: reservationColors.softSurface, borderWidth: 0, borderColor: 'transparent', shadowOpacity: 0, elevation: 0 },
});
