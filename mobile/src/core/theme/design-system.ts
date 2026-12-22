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

/** Nombres semánticos de Solicitudes, resueltos con el tema central. */
export const solicitudesColors = {
  background: colors.background,
  surface: colors.surface,
  textPrimary: colors.ink,
  textSecondary: colors.textMuted,
  accent: colors.primaryAction,
  accentDark: colors.primarySoftText,
  accentOn: colors.onPrimary,
  seatsOccupied: colors.primaryAction,
  seatsAvailable: colors.border,
  seatsFull: colors.success,
  travelPendingBackground: colors.primarySoft,
  travelPendingBorder: colors.primarySoftBorder,
  travelIdleBackground: colors.neutralSoftBg,
  travelIdleBorder: colors.border,
  divider: colors.border,
  searchBorder: colors.border,
  pendingChipBackground: colors.primaryAction,
  pendingChipText: colors.onPrimary,
  idleChipBackground: colors.neutralSoftBg,
  idleChipText: colors.textMuted,
  avatarBackground: colors.primarySoft,
  avatarText: colors.primarySoftText,
  acceptBackground: colors.primaryAction,
  acceptText: colors.onPrimary,
  rejectBackground: colors.dangerBg,
  rejectText: colors.danger,
  shadowColor: colors.shadowColor,
  overlay: colors.overlay,
  successSoft: colors.successBg,
  shadowOpacity: 0.08,
};

export type ColoresSolicitudes = typeof solicitudesColors;

/** El modo claro/oscuro ya lo resuelven los tokens nativos de `colors`. */
export function obtenerColoresSolicitudes(_oscuro: boolean): ColoresSolicitudes {
  return solicitudesColors;
}
