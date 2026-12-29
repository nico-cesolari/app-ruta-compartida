// Archivo: mobile/src/presentation/components/SkeletonLista.tsx
/**
 * Placeholder visual compartido para cargas iniciales de listas.
 * La estructura evita saltos de layout mientras llega el contenido real.
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, shadow, spacing } from '../../core/theme/theme';
import { SkeletonFrame } from './SkeletonFrame';

interface Props {
  cantidad?: number;
  variante?: 'fila' | 'tarjeta';
}

export function SkeletonLista({ cantidad = 3, variante = 'fila' }: Props) {
  // Limita el trabajo de renderizado incluso si una pantalla recibe un valor inesperado.
  const elementos = Number.isFinite(cantidad)
    ? Math.max(1, Math.min(8, Math.floor(cantidad)))
    : 3;

  return (
    <SkeletonFrame etiqueta={`Cargando ${elementos} elementos`} style={styles.contenedor}>
      <View style={styles.lista}>
        {Array.from({ length: elementos }, (_, indice) => (
          <View key={indice} style={[styles.elemento, variante === 'tarjeta' && styles.elementoTarjeta]}>
            <View style={styles.avatar} />
            <View style={styles.lineas}>
              <View style={[styles.linea, styles.titulo, { width: indice % 2 === 0 ? '62%' : '48%' }]} />
              <View style={[styles.linea, styles.detalle, { width: indice % 2 === 0 ? '88%' : '72%' }]} />
              {variante === 'tarjeta' ? <View style={[styles.linea, styles.detalle, { width: '46%' }]} /> : null}
            </View>
            {variante === 'tarjeta' ? <View style={styles.accion} /> : null}
          </View>
        ))}
      </View>
    </SkeletonFrame>
  );
}

const styles = StyleSheet.create({
  contenedor: { width: '100%' },
  lista: { gap: spacing.sm, marginTop: spacing.md, width: '100%' },
  elemento: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  elementoTarjeta: {
    minHeight: 108,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  avatar: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.border },
  lineas: { flex: 1, gap: spacing.sm },
  linea: { height: 10, borderRadius: radius.pill, backgroundColor: colors.border },
  titulo: { height: 13 },
  detalle: { opacity: 0.7 },
  accion: { width: 56, height: 28, borderRadius: radius.md, backgroundColor: colors.primarySoft },
});
