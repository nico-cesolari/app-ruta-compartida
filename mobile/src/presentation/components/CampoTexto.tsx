// Archivo: mobile/src/presentation/components/CampoTexto.tsx
/** Proporciona un campo de texto reutilizable para formularios. */
import React, { forwardRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { Icono } from './Icono';
import { dimensions, fontSize, radius, spacing } from '../../core/theme/design-system';
import { useTema } from '../context/TemaContext';
import { limitarCaracteresUnicode } from '../utils/TextoUnicode';
/** Tipo de la instancia de TextInput (en RN 0.87 `TextInput` es un valor). */
export type TextInputRef = React.ComponentRef<typeof TextInput>;

interface CampoTextoProps extends TextInputProps {
  etiqueta: string;
  /** Mensaje de error (rojo). Si viene, la superficie se tiñe suavemente. */
  error?: string;
  /** Prop de compatibilidad; el estado válido no modifica el color del campo. */
  valido?: boolean;
  contrasena?: boolean;
}

export const CampoTexto = forwardRef<TextInputRef, CampoTextoProps>(
  function CampoTexto(
    {
      etiqueta,
      error,
      contrasena = false,
      value,
      defaultValue,
      onChangeText,
      onFocus,
      onBlur,
      style,
      maxLength,
      ...resto
    },
    ref,
  ) {
    const { palette } = useTema();
    const [enfocado, setEnfocado] = useState(false);
    const [mostrarContrasena, setMostrarContrasena] = useState(false);

    const alternarVisibilidad = () => setMostrarContrasena(v => !v);

    return (
      <View style={styles.contenedor}>
        <Text style={[styles.etiqueta, { color: palette.text }]}>{etiqueta}</Text>

        <View style={[styles.caja, {
          backgroundColor: error ? palette.dangerBg : enfocado ? palette.primarySoft : palette.surface,
          borderColor: error ? palette.danger : enfocado ? palette.primaryAction : palette.border,
        }]}>
          <TextInput
            {...resto}
            ref={ref}
            value={value}
            defaultValue={value === undefined ? defaultValue : undefined}
            onChangeText={texto => onChangeText?.(
              typeof maxLength === 'number'
                ? limitarCaracteresUnicode(texto, maxLength)
                : texto,
            )}
            secureTextEntry={contrasena ? !mostrarContrasena : resto.secureTextEntry}
            style={[styles.input, { color: palette.text }, style]}
            placeholderTextColor={palette.textMuted}
            accessibilityLabel={etiqueta}
            accessibilityHint={error ? `Error: ${error}. Corregí este dato antes de continuar.` : resto.accessibilityHint}
            selectionColor={palette.primaryAction}
            autoCapitalize={resto.autoCapitalize ?? 'none'}
            autoCorrect={resto.autoCorrect ?? false}
            spellCheck={resto.spellCheck ?? false}
            onFocus={e => {
              setEnfocado(true);
              onFocus?.(e);
            }}
            onBlur={e => {
              setEnfocado(false);
              onBlur?.(e);
            }}
          />

          {contrasena && (
            <Pressable
              style={styles.botonOjo}
              onPress={alternarVisibilidad}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={
                mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'
              }
              accessibilityHint="Cambia si la contraseña se muestra o permanece oculta."
              accessibilityState={{ expanded: mostrarContrasena }}
            >
              <Icono nombre={mostrarContrasena ? 'eye' : 'eye-off'} tamano={21} color={palette.textMuted} />
            </Pressable>
          )}
        </View>

        {error ? (
          <Text style={[styles.error, { color: palette.danger }]} accessibilityLiveRegion="polite" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  contenedor: { marginBottom: spacing.md },
  etiqueta: {
    fontSize: fontSize.sm + 1,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: dimensions.controlHeight,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
  },
  input: {
    flex: 1,
    fontSize: fontSize.md,
    paddingVertical: 0,
  },
  botonOjo: {
    marginLeft: spacing.xs,
    width: dimensions.touchTarget,
    height: dimensions.touchTarget,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: { fontSize: fontSize.sm, marginTop: spacing.xs },
});
