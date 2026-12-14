// Archivo: mobile/src/presentation/components/auth/IndicadorProgresoRegistro.tsx
/** Muestra el avance real de las etapas de registro. */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface Props {
  pasoActual: number;
  totalPasos: 1 | 2 | 3;
  etiqueta: string;
}

/** Dibuja segmentos independientes y destaca los pasos alcanzados. */
export function IndicadorProgresoRegistro({
  pasoActual,
  totalPasos,
  etiqueta,
}: Props) {
  const paso = Math.min(Math.max(Math.trunc(pasoActual), 1), totalPasos);

  return (
    <View
      style={styles.contenedor}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 1,
        max: totalPasos,
        now: paso,
      }}
      accessibilityLabel={`Paso ${paso} de ${totalPasos}: ${etiqueta}`}
    >
      <View style={styles.informacion}>
        <Text style={styles.etiqueta}>{etiqueta}</Text>
        <Text style={styles.numero}>
          {totalPasos === 1
            ? 'Último paso'
            : `Paso ${paso} de ${totalPasos}`}
        </Text>
      </View>

      <View style={styles.segmentos}>
        {Array.from({ length: totalPasos }, (_, indice) => (
          <View
            key={indice}
            style={[
              styles.segmento,
              indice < paso && styles.segmentoActivo,
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    width: '100%',
    marginTop: 4,
    marginBottom: 28,
  },
  informacion: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  etiqueta: {
    color: '#121C3D',
    fontSize: 13,
    fontWeight: '600',
  },
  numero: {
    color: '#5F6B80',
    fontSize: 12,
    fontWeight: '600',
  },
  segmentos: {
    flexDirection: 'row',
    gap: 7,
    width: '100%',
  },
  segmento: {
    flex: 1,
    height: 5,
    borderRadius: 999,
    backgroundColor: '#E3E7EF',
  },
  segmentoActivo: {
    backgroundColor: '#B45309',
  },
});