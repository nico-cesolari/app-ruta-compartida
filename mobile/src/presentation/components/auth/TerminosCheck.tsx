import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

interface Props {
  aceptado: boolean;
  onCambiar: (valor: boolean) => void;
  onVerTerminos: () => void;
  mostrarError?: boolean;
}

export function TerminosCheck({
  aceptado,
  onCambiar,
  onVerTerminos,
  mostrarError,
}: Props) {
  const conError = Boolean(mostrarError && !aceptado);

  return (
    <View>
      <View style={styles.fila}>
        <Pressable
          onPress={() => onCambiar(!aceptado)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: aceptado }}
          accessibilityLabel="Aceptar Términos y Condiciones"
          style={styles.areaToque}
        >
          <View
            style={[
              styles.caja,
              aceptado && styles.cajaActiva,
              conError && styles.cajaError,
            ]}
          >
            {aceptado && (
              <Feather name="check" size={15} color="#FFFFFF" />
            )}
          </View>
        </Pressable>

        <Text style={styles.texto}>
          Acepto los{' '}
          <Text style={styles.link} onPress={onVerTerminos}>
            Términos y Condiciones
          </Text>
        </Text>
      </View>

      {conError && (
        <Text style={styles.error}>
          Tenés que aceptar los Términos y Condiciones para continuar.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  areaToque: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  caja: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#8A94A6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cajaActiva: {
    backgroundColor: '#B45309',
    borderColor: '#B45309',
  },
  cajaError: {
    borderColor: '#B91C1C',
  },
  texto: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
    color: '#5F6B80',
  },
  link: {
    color: '#B45309',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  error: {
    fontSize: 13,
    color: '#B91C1C',
    marginLeft: 52,
    marginTop: 4,
  },
});