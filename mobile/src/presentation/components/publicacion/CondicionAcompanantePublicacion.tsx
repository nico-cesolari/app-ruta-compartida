// Archivo: mobile/src/presentation/components/publicacion/CondicionAcompanantePublicacion.tsx
import React from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { limitarCaracteresUnicode } from '../../utils/TextoUnicode';

interface Props {
  titulo: string;
  descripcion: string;
  acepta: boolean;
  condiciones: string;
  placeholder: string;
  accessibilityLabel: string;
  error?: string;
  deshabilitado?: boolean;
  onCambiarAceptacion: (acepta: boolean) => void;
  onCambiarCondiciones: (valor: string) => void;
  onCampoEnfocado?: (target: number) => void;
}

/** Controla aceptación y requisitos de seguridad para un tipo de acompañante. */
export function CondicionAcompanantePublicacion({
  titulo,
  descripcion,
  acepta,
  condiciones,
  placeholder,
  accessibilityLabel,
  error,
  deshabilitado = false,
  onCambiarAceptacion,
  onCambiarCondiciones,
  onCampoEnfocado,
}: Props) {
  return (
    <View>
      <View style={[styles.fila, acepta && styles.filaActiva]}>
        <View style={styles.textos}>
          <Text style={[styles.titulo, acepta && styles.tituloActivo]}>{titulo}</Text>
          <Text style={styles.descripcion}>{descripcion}</Text>
        </View>
        <Switch
          value={acepta}
          onValueChange={onCambiarAceptacion}
          disabled={deshabilitado}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={colors.surface}
        />
      </View>

      {acepta ? (
        <View style={styles.detalle}>
          <TextInput
            value={condiciones}
            onChangeText={valor => onCambiarCondiciones(limitarCaracteresUnicode(valor, 300))}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            multiline
            onFocus={evento => onCampoEnfocado?.(evento.nativeEvent.target)}
            editable={!deshabilitado}
            style={styles.input}
            accessibilityLabel={accessibilityLabel}
          />
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Text style={styles.descripcion}>
            El pasajero verá estas condiciones antes de solicitar la reserva.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md, marginBottom: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  filaActiva: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder },
  textos: { flex: 1, minWidth: 0, paddingRight: spacing.sm },
  titulo: { color: colors.ink, fontWeight: '700', fontSize: 13, lineHeight: 18, marginBottom: spacing.xs },
  tituloActivo: { color: colors.primaryDark },
  descripcion: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginBottom: spacing.md },
  detalle: { padding: spacing.md, marginBottom: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder },
  input: { borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontSize: 14, lineHeight: 20, color: colors.text, marginBottom: spacing.md, minHeight: 92, textAlignVertical: 'top' },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17, fontWeight: '600', marginTop: spacing.xs },
});
