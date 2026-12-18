// Archivo: mobile/src/presentation/components/auth/TerminosCheck.tsx
// ¿Para qué sirve? Presenta la aceptación conjunta de los documentos legales.
// ¿Qué hace? Mantiene una única casilla y permite abrir cada documento por separado.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

interface Props {
  aceptado: boolean;
  onCambiar: (valor: boolean) => void;
  onVerTerminos: () => void;
  onVerPrivacidad: () => void;
  mostrarError?: boolean;
}

/** Renderiza una tarjeta compacta de aceptación con enlaces legales independientes. */
export function TerminosCheck({
  aceptado,
  onCambiar,
  onVerTerminos,
  onVerPrivacidad,
  mostrarError,
}: Props) {
  const conError = Boolean(mostrarError && !aceptado);

  return (
    <View>
      <Pressable
        onPress={() => onCambiar(!aceptado)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: aceptado }}
        accessibilityLabel="Acepto los Términos y Condiciones y la Política de Privacidad"
        style={[
          styles.tarjeta,
          aceptado && styles.tarjetaActiva,
          conError && styles.tarjetaError,
        ]}
      >
        <View
          style={[
            styles.caja,
            aceptado && styles.cajaActiva,
            conError && styles.cajaError,
          ]}
        >
          {aceptado ? (
            <Feather name="check" size={12} color="#FFFFFF" />
          ) : null}
        </View>

        <Text style={styles.texto}>
          Acepto los{' '}
          <Text
            style={styles.link}
            accessibilityRole="link"
            onPress={(event) => {
              event.stopPropagation();
              onVerTerminos();
            }}
          >
            Términos y Condiciones
          </Text>
          {' '}y la{' '}
          <Text
            style={styles.link}
            accessibilityRole="link"
            onPress={(event) => {
              event.stopPropagation();
              onVerPrivacidad();
            }}
          >
            Política de Privacidad
          </Text>
          .
        </Text>
      </Pressable>

      {conError ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          Tenés que aceptar los Términos y Condiciones y la Política de
          Privacidad para continuar.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    width: '100%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#D6D3D1',
    backgroundColor: '#FFFDFC',
  },
  tarjetaActiva: {
    borderColor:  '#B45309',
  },
  tarjetaError: {
    borderColor: '#B91C1C',
  },
  caja: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#A8A29E',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginTop: 1,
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
    fontSize: 12,
    lineHeight: 17,
    color: '#44403C',
    paddingTop: 1,
  },
  link: {
    color: '#B45309',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  error: {
    fontSize: 12,
    lineHeight: 16,
    color: '#B91C1C',
    marginTop: 5,
    marginLeft: 2,
  },
});
