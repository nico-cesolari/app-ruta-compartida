// Archivo: mobile/src/presentation/components/LoadingView.tsx
/** Presenta el estado de carga de una sección o pantalla. */
// Estado de carga compartido: visual claro, sin contornos y con contexto para la persona.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../core/theme/design-system';
import { LogoPin } from './marca/LogoPin';
import { SkeletonFrame } from './SkeletonFrame';

interface Props {
  /** Mensaje principal de la operación en curso. */
  mensaje?: string;
  /** Explicación opcional cuando una operación tarda unos segundos. */
  detalle?: string;
  /** Adapta el texto a una búsqueda de resultados. */
  modo?: 'cargando' | 'buscando';
}

export function LoadingView({ mensaje, detalle, modo = 'cargando' }: Props) {
  const titulo = mensaje ?? (modo === 'buscando' ? 'Buscando opciones' : 'Preparando tu experiencia');
  const explicacion = detalle ?? (modo === 'buscando'
    ? 'Estamos encontrando resultados para tu ruta.'
    : 'Esto puede tardar unos segundos.');

  return (
    <SkeletonFrame etiqueta={`${titulo}. ${explicacion}`} style={styles.contenedor}>
      <View style={styles.encabezado}>
        <View style={styles.logoFondo}>
          <LogoPin tamano={42} />
        </View>
        <View style={styles.textos}>
          <Text style={styles.titulo}>{titulo}</Text>
          <Text style={styles.detalle}>{explicacion}</Text>
        </View>
      </View>
      <View style={styles.tarjeta}>
        <View style={styles.filaRuta}>
          <View style={styles.puntosRuta}>
            <View style={styles.puntoOrigen} />
            <View style={styles.conector} />
            <View style={styles.puntoDestino} />
          </View>
          <View style={styles.lineasRuta}>
            <View style={styles.lineaPrincipal} />
            <View style={styles.lineaSecundaria} />
          </View>
        </View>
        <View style={styles.divisor} />
        <View style={styles.filaDatos}>
          <View style={styles.bloqueIcono} />
          <View style={styles.lineasDatos}>
            <View style={styles.lineaCorta} />
            <View style={styles.lineaLarga} />
          </View>
        </View>
      </View>
      <View style={styles.filaInferior}>
        <View style={styles.lineaInferiorLarga} />
        <View style={styles.lineaInferiorCorta} />
      </View>
    </SkeletonFrame>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    backgroundColor: colors.background,
    gap: spacing.lg,
  },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  logoFondo: {
    width: 68,
    height: 68,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textos: { flex: 1, minWidth: 0, gap: spacing.xs },
  titulo: {
    color: colors.ink,
    ...typography.heading,
    letterSpacing: -0.25,
  },
  detalle: {
    color: colors.textMuted,
    ...typography.body,
    marginTop: 1,
  },
  tarjeta: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    gap: spacing.lg,
  },
  filaRuta: { flexDirection: 'row', gap: spacing.md, minHeight: 76 },
  puntosRuta: { width: 14, alignItems: 'center', justifyContent: 'space-between' },
  puntoOrigen: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.primarySoft, borderWidth: 2, borderColor: colors.primary },
  conector: { flex: 1, width: 2, backgroundColor: colors.border },
  puntoDestino: { width: 9, height: 9, borderRadius: 2, backgroundColor: colors.primarySoft, transform: [{ rotate: '45deg' }] },
  lineasRuta: { flex: 1, justifyContent: 'space-around', paddingVertical: spacing.sm },
  lineaPrincipal: { height: 13, width: '82%', borderRadius: 7, backgroundColor: colors.border },
  lineaSecundaria: { height: 9, width: '56%', borderRadius: 6, backgroundColor: colors.border, opacity: 0.7 },
  divisor: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  filaDatos: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  bloqueIcono: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primarySoft },
  lineasDatos: { flex: 1, gap: spacing.sm },
  lineaCorta: { height: 9, width: '38%', borderRadius: 6, backgroundColor: colors.border },
  lineaLarga: { height: 11, width: '76%', borderRadius: 6, backgroundColor: colors.border },
  filaInferior: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  lineaInferiorLarga: { width: '48%', height: 8, borderRadius: 5, backgroundColor: colors.border },
  lineaInferiorCorta: { width: '24%', height: 8, borderRadius: 5, backgroundColor: colors.border },
});
