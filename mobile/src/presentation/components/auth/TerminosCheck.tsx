// Archivo: mobile/src/presentation/components/auth/TerminosCheck.tsx
/** Permite aceptar los términos y condiciones del servicio. */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, fontSize } from '../../../core/theme/theme';

interface Props {
  aceptado: boolean;
  onCambiar: (valor: boolean) => void;
  onVerTerminos: () => void;
  /** Muestra el error si se intentó continuar sin aceptar. */
  mostrarError?: boolean;
}

export function TerminosCheck({
  aceptado,
  onCambiar,
  onVerTerminos,
  mostrarError,
}: Props) {
  const conError = mostrarError && !aceptado;
  return (
    <View>
      <View style={styles.fila}>
        <Pressable
          onPress={() => onCambiar(!aceptado)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: aceptado }}
          accessibilityLabel="Aceptar Términos y Condiciones"
          hitSlop={8}
          style={[
            styles.caja,
            aceptado && styles.cajaActiva,
            conError && styles.cajaError,
          ]}
        >
          {aceptado ? <Feather name="check" size={16} color="#FFF" /> : null}
        </Pressable>
        <Text style={styles.texto}>
          Acepto los{' '}
          <Text style={styles.link} onPress={onVerTerminos}>
            Términos y Condiciones
          </Text>
        </Text>
      </View>
      {conError ? (
        <Text style={styles.error}>
          Tenés que aceptar los Términos y Condiciones para continuar.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'flex-start', width: '100%' },
  caja: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 2,
    flexShrink: 0,
  },
  cajaActiva: { backgroundColor: colors.primary },
  cajaError: { backgroundColor: colors.dangerBg },
  texto: { flex: 1, flexShrink: 1, fontSize: fontSize.sm, lineHeight: 21, color: colors.textMuted },
  link: { color: colors.primary, fontWeight: '700' },
  error: {
    fontSize: fontSize.sm,
    color: colors.danger,
    textAlign: 'left',
    marginLeft: 32,
    marginTop: 6,
  },
});