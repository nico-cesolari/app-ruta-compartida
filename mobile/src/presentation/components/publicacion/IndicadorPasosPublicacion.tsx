// Archivo: mobile/src/presentation/components/publicacion/IndicadorPasosPublicacion.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { useIdioma } from '../../context/IdiomaContext';

type PasoPublicacion = 1 | 2 | 3 | 4;
const PASOS = [
  { titulo: 'Ruta', numero: 1 },
  { titulo: 'Vehículo y precio', numero: 2 },
  { titulo: 'Condiciones', numero: 3 },
  { titulo: 'Revisar', numero: 4 },
] as const;

/** En el primer paso usa una cabecera compacta; conserva el indicador actual en los pasos siguientes. */
export function IndicadorPasosPublicacion({ paso }: { paso: PasoPublicacion }) {
  const { t } = useIdioma();
  const etapaActual = PASOS.find(etapa => etapa.numero === paso) ?? PASOS[0];
  const restantes = 4 - paso;

  return (
    <View
      style={styles.contenedor}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Paso ${paso} de 4: ${etapaActual.titulo}`}
      accessibilityValue={{ min: 1, max: 4, now: paso }}
    >
      {paso === 1 ? (
        <Text style={styles.resumenRuta}>
          {t('publication.stepSummary').replace('{step}', '1').replace('{title}', etapaActual.titulo)}
        </Text>
      ) : (
        <>
          <View style={styles.encabezado}>
            <Text style={styles.etiqueta}>PUBLICAR VIAJE</Text>
            <Text style={styles.contador}>{paso} / 4</Text>
          </View>
        </>
      )}

      <View
        style={styles.progreso}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {PASOS.map(etapa => (
          <View
            key={etapa.numero}
            style={[
              styles.tramo,
              etapa.numero <= paso && styles.tramoCompletado,
              etapa.numero === paso && styles.tramoActual,
            ]}
          />
        ))}
      </View>

      {paso === 1 ? null : (
        <View style={styles.etapaActual}>
          <View style={styles.numero}>
            <Text style={styles.numeroTexto}>{paso}</Text>
          </View>
          <View style={styles.etapaActualTextos}>
            <Text style={styles.titulo}>{etapaActual.titulo}</Text>
            <Text style={styles.detalle}>
              {paso === 4
                ? 'Último paso · Revisá los datos antes de publicar'
                : `${restantes} ${restantes === 1 ? 'paso restante' : 'pasos restantes'} para publicar`}
            </Text>
          </View>
          <View style={styles.estadoPaso}>
            <Text style={styles.estadoPasoTexto}>{paso === 4 ? 'REVISIÓN' : 'EN CURSO'}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { marginBottom: spacing.lg, paddingHorizontal: 2 },
  resumenRuta: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '800', marginBottom: spacing.sm },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  etiqueta: { color: colors.textMuted, fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 1 },
  contador: { color: colors.primaryDark, fontSize: 12, lineHeight: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  progreso: { flexDirection: 'row', gap: 6, marginBottom: spacing.sm },
  tramo: { flex: 1, height: 5, borderRadius: radius.pill, backgroundColor: colors.border },
  tramoCompletado: { backgroundColor: colors.primarySoftBorder },
  tramoActual: { height: 6, backgroundColor: colors.primaryAction },
  etapaActual: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: 16, borderWidth: 1, borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoftSurface },
  numero: { width: 34, height: 34, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.primaryAction },
  numeroTexto: { color: colors.onPrimary, fontSize: 14, lineHeight: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  etapaActualTextos: { flex: 1, minWidth: 0, gap: 2 },
  titulo: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '800' },
  detalle: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  estadoPaso: { flexShrink: 0, minHeight: 24, justifyContent: 'center', paddingHorizontal: 8, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  estadoPasoTexto: { color: colors.primaryDark, fontSize: 11, lineHeight: 15, fontWeight: '800', letterSpacing: 0.55 },
});
