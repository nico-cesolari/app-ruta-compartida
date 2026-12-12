// Archivo: mobile/src/presentation/components/FilaAccionAyuda.tsx
/**
 * Fila accesible de navegación dentro del centro de ayuda.
 */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors } from '../../core/theme/theme';
import { Icono } from './Icono';
import { styles } from '../styles/PantallaAyudaSoporte.styles';

interface Props {
  icono: 'book-open' | 'mail' | 'flag' | 'file-text' | 'lock';
  titulo: string;
  descripcion: string;
  onPress: () => void;
  ultima?: boolean;
  urgente?: boolean;
}

export function FilaAccionAyuda({
  icono,
  titulo,
  descripcion,
  onPress,
  ultima = false,
  urgente = false,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${titulo}. ${descripcion}`}
      onPress={onPress}
      style={[styles.filaAccion, !ultima && styles.filaAccionBorde]}
    >
      <View style={[styles.iconoFila, urgente && styles.iconoUrgente]}>
        <Icono nombre={icono} tamano={18} color={urgente ? colors.danger : colors.primaryDark} />
      </View>
      <View style={styles.filaAccionTexto}>
        <Text style={styles.filaTitulo}>{titulo}</Text>
        <Text style={styles.textoSecundario}>{descripcion}</Text>
      </View>
      <Icono nombre="chevron-right" tamano={19} color={colors.textMuted} />
    </Pressable>
  );
}
