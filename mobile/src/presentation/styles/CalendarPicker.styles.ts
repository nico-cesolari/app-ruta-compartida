// Archivo: mobile/src/presentation/styles/CalendarPicker.styles.ts
/** Estilos del calendario y sus selectores de fecha. */
import { StyleSheet } from 'react-native';
import { colors, dimensions, fontSize, radius, shadow, spacing } from '../../core/theme/design-system';

export const styles = StyleSheet.create({
  campo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 52,
    marginBottom: spacing.sm,
  },

  campoConEtiqueta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    minHeight: 58,
    backgroundColor: 'transparent',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  grupoEtiqueta: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },

  etiquetaCampo: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },

  campoCompacto: {
    width: '100%',
    minHeight: 44,
    marginBottom: 0,
    paddingHorizontal: spacing.sm,
    gap: 4,
    borderWidth: 0,
    borderRadius: radius.pill,
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },

  campoCompactoActivo: {
    backgroundColor: colors.primaryAction,
  },

  campoCompactoCompleto: {
    backgroundColor: colors.primaryAction,
  },

  campoCompleto: {
    backgroundColor: colors.primaryAction,
  },

  campoIcono: {
    width: dimensions.iconSurface,
    height: dimensions.iconSurface,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },

  campoIconoCompacto: {
    width: 20,
    height: 20,
    backgroundColor: 'transparent',
    marginRight: 0,
  },

  campoIconoCompactoCompleto: {
    backgroundColor: 'transparent',
  },

  campoIconoCompleto: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },

  campoTexto: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },

  placeholder: {
    color: colors.textMuted,
    fontWeight: '500',
  },

  campoTextoCompacto: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 18,
    color: colors.ink,
    fontWeight: '800',
    letterSpacing: 0.05,
  },

  campoTextoCompactoActivo: {
    color: colors.onPrimary,
  },

  campoTextoCompactoCompleto: {
    color: colors.onPrimary,
    fontWeight: '800',
  },

  campoTextoCompleto: {
    color: colors.onPrimary,
    fontWeight: '700',
  },

  // Tarjeta independiente de fecha para Buscar viajes.
  campoTarjetaCompacta: {
    width: '100%',
    height: 63,
    minHeight: 63,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingLeft: 15,
    paddingRight: 15,
    marginBottom: 0,
    borderWidth: 0,
    borderRadius: 15,
    backgroundColor: colors.surface,
    ...shadow.card,
  },

  campoTarjetaIcono: {
    width: 20,
    height: 20,
    flexShrink: 0,
    marginRight: 8,
    marginBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  campoTarjetaTextos: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },

  campoTarjetaEtiqueta: {
    color: colors.textMuted,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: -0.1,
  },

  campoTarjetaEtiquetaCompacta: {
    fontSize: 12,
    lineHeight: 16,
  },

  campoTarjetaValor: {
    color: colors.ink,
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 2,
    fontWeight: '500',
    letterSpacing: -0.2,
  },

  campoTarjetaChevron: {
    width: 18,
    height: 18,
    flexShrink: 0,
    marginLeft: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },

  fondoModal: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlay,
  },

  modal: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: spacing.lg,
    paddingBottom: spacing.sm,
  },

  modalCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },

  titulo: {
    fontSize: fontSize.lg,
    color: colors.ink,
    fontWeight: '700',
  },

  subtitulo: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    marginTop: 3,
  },

  cerrar: {
    width: dimensions.touchTarget,
    height: dimensions.touchTarget,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  segmentos: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    padding: 4,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },

  segmento: {
    flex: 1,
    minHeight: dimensions.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },

  segmentoActivo: {
    backgroundColor: colors.primarySoft,
  },

  segmentoTexto: {
    color: colors.textMuted,
    fontWeight: '700',
    fontSize: fontSize.sm,
  },

  segmentoTextoActivo: {
    color: colors.primaryDark,
  },

  navegacionMes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },

  flecha: {
    minWidth: dimensions.touchTarget,
    minHeight: dimensions.touchTarget,
    padding: spacing.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  flechaDeshabilitada: {
    opacity: 0.45,
  },

  celdaDeshabilitada: {
    opacity: 0.42,
  },

  mesTitulo: {
    color: colors.ink,
    fontSize: fontSize.md,
    fontWeight: '700',
  },

  grilla: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  diaSemana: {
    width: '14.2857%',
    textAlign: 'center',
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textMuted,
    paddingVertical: spacing.sm,
  },

  celda: {
    minWidth: 44,
    minHeight: 44,
    width: '14.2857%',
    height: dimensions.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
  },

  celdaSeleccionada: {
    backgroundColor: colors.primaryAction,
  },

  celdaRango: {
    backgroundColor: colors.primarySoft,
  },

  numeroDia: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },

  numeroSeleccionado: {
    color: colors.onPrimary,
    fontWeight: '700',
  },

  diaPasado: {
    color: colors.textMuted,
  },

  resumen: {
    minHeight: 24,
    color: colors.textMuted,
    textAlign: 'center',
    fontSize: fontSize.sm,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },

  acciones: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },

  botonLimpiar: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  limpiarTexto: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textMuted,
  },

  botonConfirmar: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primaryAction,
    alignItems: 'center',
    justifyContent: 'center',
  },

  botonDeshabilitado: {
    opacity: 0.4,
  },

  confirmarTexto: {
    color: colors.onPrimary,
    fontWeight: '700',
    fontSize: fontSize.sm,
  },
});