// Archivo: mobile/src/presentation/components/PermisoPanel.tsx
/** Explica un permiso del dispositivo y permite solicitarlo o abrir ajustes. */
// Panel a pantalla completa para pedir un permiso (icono, texto y 2 botones).
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icono, NombreIcono } from './Icono';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { PrimaryButton } from './PrimaryButton';
import { ScreenContainer } from './ScreenContainer';

interface Props {
  icono: NombreIcono;
  titulo: string;
  descripcion: string;
  textoBoton: string;
  onActivar: () => void;
  onOmitir: () => void;
  cargando?: boolean;
}

export function PermisoPanel({
  icono,
  titulo,
  descripcion,
  textoBoton,
  onActivar,
  onOmitir,
  cargando,
}: Props) {
  return (
    <ScreenContainer>
      <View style={styles.centro}>
        <View style={styles.circulo}>
          <Icono nombre={icono} tamano={48} color={colors.primary} />
        </View>
        <Text style={styles.titulo}>{titulo}</Text>
        <Text style={styles.texto}>{descripcion}</Text>
      </View>
      <PrimaryButton
        titulo={textoBoton}
        onPress={onActivar}
        cargando={cargando}
      />
      <Pressable
        onPress={onOmitir}
        disabled={cargando}
        accessibilityRole="button"
        accessibilityLabel="Ahora no, continuar sin habilitar el permiso"
        accessibilityState={{ disabled: cargando }}
        hitSlop={8}
        style={styles.omitir}
      >
        <Text style={styles.omitirTexto}>Ahora no</Text>
      </Pressable>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  circulo: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
  texto: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 24,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  omitir: { alignSelf: 'center', paddingVertical: spacing.md },
  omitirTexto: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.textMuted,
  },
});