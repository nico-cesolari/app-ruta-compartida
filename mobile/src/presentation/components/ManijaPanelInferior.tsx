// Archivo: mobile/src/presentation/components/ManijaPanelInferior.tsx
/** Manija visual compartida por todos los paneles inferiores. */
import React from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';

interface Props {
  panHandlers?: ReturnType<typeof PanResponder.create>['panHandlers'];
}

export function ManijaPanelInferior({ panHandlers }: Props) {
  return (
    <View
      {...panHandlers}
      style={styles.zona}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.linea} />
    </View>
  );
}

const styles = StyleSheet.create({
  zona: {
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linea: {
    width: 84,
    height: 9,
    borderRadius: 999,
    backgroundColor: '#D1D1D1',
  },
});