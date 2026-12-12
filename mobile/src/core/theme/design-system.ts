// Archivo: mobile/src/core/theme/design-system.ts
/**
 * Entrada pública del Design System móvil.
 *
 * Los valores físicos y los colores claros/oscuros se definen en theme.ts y
 * paletas.ts. Este módulo les da nombres semánticos estables a los componentes.
 */
import {
  colors,
  dimensions,
  fontSize,
  radius,
  shadow,
  spacing,
  typography,
  reservationColors,
} from './theme';

export { colors, dimensions, fontSize, radius, shadow, spacing, typography, reservationColors };

export const tokensSistema = {
  color: {
    brand: colors.primary,
    brandAccent: '#F28C28',
    action: colors.primaryAction,
    onAction: colors.onPrimary,
    ink: colors.ink,
    text: colors.text,
    textMuted: colors.textMuted,
    background: colors.background,
    surface: colors.surface,
    surfaceSubtle: colors.neutralSoftBg,
    border: colors.border,
    success: colors.success,
    successSoft: colors.successBg,
    warning: colors.warning,
    warningSoft: colors.warningBg,
    danger: colors.danger,
    dangerSoft: colors.dangerBg,
    info: colors.statusBlue,
  },
  spacing,
  radius,
  fontSize,
  typography,
  dimensions,
  shadow,
} as const;

export type TonoEtiquetaSistema = 'success' | 'warning' | 'danger' | 'info' | 'neutral';
