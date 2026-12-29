// Archivo: mobile/src/presentation/components/publicacion/IndicadorPasosPublicacion.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';

type PasoPublicacion = 1 | 2 | 3;

const PASOS = [
  {
    titulo: 'Recorrido y fecha',
    detalle: 'Definí origen, destino y cuándo vas a viajar.',
  },
  {
    titulo: 'Vehículo y precio',
    detalle: 'Elegí el vehículo, las plazas y cuánto cobrar.',
  },
  {
    titulo: 'Condiciones del viaje',
    detalle: 'Configurá equipaje, mascotas y demás condiciones.',
  },
] as const;

/** Resume el avance real del flujo de publicación en sus tres etapas principales. */
export function IndicadorPasosPublicacion({ paso }: { paso: PasoPublicacion }) {
  const etapaActual = PASOS[paso - 1];

  return (
    <View
      style={styles.contenedor}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Paso ${paso} de 3: ${etapaActual.titulo}`}
      accessibilityValue={{ min: 1, max: 3, now: paso }}
    >
      <View style={styles.encabezado}>
        <Text style={styles.etiqueta}>PUBLICAR VIAJE</Text>
        <Text style={styles.contador}>Paso {paso} de 3</Text>
      </View>

      <View
        style={styles.progreso}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {PASOS.map((etapa, indice) => (
          <View
            key={etapa.titulo}
            style={[
              styles.tramo,
              indice + 1 < paso && styles.tramoCompletado,
              indice + 1 === paso && styles.tramoActual,
            ]}
          />
        ))}
      </View>

      <View style={styles.etapaActual}>
        <View style={styles.numero}>
          <Text style={styles.numeroTexto}>{paso}</Text>
        </View>
        <View style={styles.etapaActualTextos}>
          <Text style={styles.titulo}>{etapaActual.titulo}</Text>
          <Text style={styles.detalle}>{etapaActual.detalle}</Text>
        </View>
        <View style={[styles.estadoPaso, paso === 3 && styles.estadoPasoFinal]}>
          <Text style={[styles.estadoPasoTexto, paso === 3 && styles.estadoPasoTextoFinal]}>
            {paso === 3 ? 'ÚLTIMA' : 'EN CURSO'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: spacing.sm, marginBottom: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  etiqueta: { color: colors.textMuted, fontSize: 10, lineHeight: 14, fontWeight: '800', letterSpacing: 1 },
  contador: { color: colors.primaryDark, fontSize: 12, lineHeight: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  progreso: { flexDirection: 'row', gap: spacing.xs },
  tramo: { flex: 1, height: 5, borderRadius: radius.pill, backgroundColor: colors.border },
  tramoCompletado: { backgroundColor: colors.primarySoftBorder },
  tramoActual: { backgroundColor: colors.primaryAction },
  etapaActual: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xs },
  numero: { width: 34, height: 34, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  numeroTexto: { color: colors.primaryDark, fontSize: 14, lineHeight: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  etapaActualTextos: { flex: 1, minWidth: 0, gap: 2 },
  titulo: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '800' },
  detalle: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
  estadoPaso: { flexShrink: 0, minHeight: 24, justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  estadoPasoFinal: { backgroundColor: colors.successBg },
  estadoPasoTexto: { color: colors.primaryDark, fontSize: 10, lineHeight: 14, fontWeight: '800', letterSpacing: 0.45 },
  estadoPasoTextoFinal: { color: colors.success },
});
