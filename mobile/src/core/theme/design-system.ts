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

/** Paleta semántica exclusiva de Solicitudes del conductor. */
export const solicitudesColors = {
  light: {
    background: '#F8F4EF',
    surface: '#FFFFFF',
    textPrimary: '#2B2118',
    textSecondary: '#6E5E50',
    accent: '#A65A25',
    accentDark: '#8A4A1A',
    accentOn: '#FFFFFF',
    seatsOccupied: '#7A3E12',
    seatsAvailable: '#E9D6C2',
    seatsFull: '#4F7A3A',
    travelPendingBackground: '#FCE9D6',
    travelPendingBorder: '#E3B88F',
    travelIdleBackground: '#F1ECE6',
    travelIdleBorder: '#E2DAD1',
    divider: '#EADFD3',
    searchBorder: '#E8DED4',
    pendingChipBackground: '#A65A25',
    pendingChipText: '#FFFFFF',
    idleChipBackground: '#E6DED5',
    idleChipText: '#6E5E50',
    avatarBackground: '#F3DCC6',
    avatarText: '#7A3E12',
    acceptBackground: '#A65A25',
    acceptText: '#FFFFFF',
    rejectBackground: '#F5E9DF',
    rejectText: '#A3281C',
    shadowColor: '#503214',
    shadowOpacity: 0.08,
    overlay: 'rgba(43,33,24,0.42)',
    successSoft: '#F1ECE6',
  },
  dark: {
    background: '#17120E',
    surface: '#221A14',
    textPrimary: '#F3E9DF',
    textSecondary: '#BFAE9E',
    accent: '#E08A4E',
    accentDark: '#E08A4E',
    accentOn: '#1B120B',
    seatsOccupied: '#E0A070',
    seatsAvailable: '#4A3A2E',
    seatsFull: '#E0A070',
    travelPendingBackground: '#3A2616',
    travelPendingBorder: '#5A3C25',
    travelIdleBackground: '#2A221B',
    travelIdleBorder: '#3A3028',
    divider: '#3A3028',
    searchBorder: '#3A3028',
    pendingChipBackground: '#E08A4E',
    pendingChipText: '#1B120B',
    idleChipBackground: '#3A3028',
    idleChipText: '#BFAE9E',
    avatarBackground: '#503522',
    avatarText: '#E0A070',
    acceptBackground: '#E08A4E',
    acceptText: '#1B120B',
    rejectBackground: '#3A2616',
    rejectText: '#E0A070',
    shadowColor: '#000000',
    shadowOpacity: 0.24,
    overlay: 'rgba(0,0,0,0.58)',
    successSoft: '#2A221B',
  },
} as const;

export type ColoresSolicitudes = {
  [K in keyof typeof solicitudesColors.light]: typeof solicitudesColors.light[K] extends number ? number : string;
};

/** Devuelve los tokens según el modo activo de TemaContext. */
export function obtenerColoresSolicitudes(oscuro: boolean): ColoresSolicitudes {
  return oscuro ? solicitudesColors.dark : solicitudesColors.light;
}

