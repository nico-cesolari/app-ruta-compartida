/**
 * Archivo: mobile/src/core/theme/theme.ts
 * Responsabilidad: Define tokens visuales («theme»).
 * Diseño de sistemas: Design System / Design Tokens.
 * Principio SOLID: Consistencia visual centralizada.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import { Appearance, DynamicColorIOS, Platform, PlatformColor } from 'react-native';
import { escalar } from './responsive';
import { PALETA_CLARA, PALETA_OSCURO } from './paletas';

/** Resuelve tokens con el tema nativo activo incluso en StyleSheet creados una sola vez. */
function colorDinamico(claro: string, oscuro: string, atributoAndroid: string): string {
  if (Platform.OS === 'ios') return DynamicColorIOS({ light: claro, dark: oscuro }) as unknown as string;
  if (Platform.OS === 'android') return PlatformColor(`?attr/${atributoAndroid}`) as unknown as string;
  return Appearance.getColorScheme() === 'dark' ? oscuro : claro;
}

/** Paleta compartida: respeta claro/oscuro también en estilos creados una sola vez. */
export const colors = {
  primary: colorDinamico(PALETA_CLARA.primary, PALETA_OSCURO.primary, 'rutaPrimary'),
  primaryAction: colorDinamico(PALETA_CLARA.primaryAction, PALETA_OSCURO.primaryAction, 'rutaPrimaryAction'),
  primaryDark: colorDinamico(PALETA_CLARA.primaryDark, PALETA_OSCURO.primaryDark, 'rutaPrimaryDark'),
  primaryContrast: colorDinamico(PALETA_CLARA.primaryContrast, PALETA_OSCURO.primaryContrast, 'rutaPrimaryContrast'),
  primaryTint: colorDinamico(PALETA_CLARA.primaryTint, PALETA_OSCURO.primaryTint, 'rutaPrimaryTint'),
  primarySoft: colorDinamico(PALETA_CLARA.primarySoft, PALETA_OSCURO.primarySoft, 'rutaPrimarySoft'),
  ink: colorDinamico(PALETA_CLARA.ink, PALETA_OSCURO.ink, 'rutaInk'),
  background: colorDinamico(PALETA_CLARA.background, PALETA_OSCURO.background, 'rutaBackground'),
  surface: colorDinamico(PALETA_CLARA.surface, PALETA_OSCURO.surface, 'rutaSurface'),
  text: colorDinamico(PALETA_CLARA.text, PALETA_OSCURO.text, 'rutaText'),
  textMuted: colorDinamico(PALETA_CLARA.textMuted, PALETA_OSCURO.textMuted, 'rutaTextMuted'),
  border: colorDinamico(PALETA_CLARA.border, PALETA_OSCURO.border, 'rutaBorder'),
  danger: colorDinamico(PALETA_CLARA.danger, PALETA_OSCURO.danger, 'rutaDanger'),
  dangerBg: colorDinamico(PALETA_CLARA.dangerBg, PALETA_OSCURO.dangerBg, 'rutaDangerBg'),
  success: colorDinamico(PALETA_CLARA.success, PALETA_OSCURO.success, 'rutaSuccess'),
  successBg: colorDinamico(PALETA_CLARA.successBg, PALETA_OSCURO.successBg, 'rutaSuccessBg'),
  warning: colorDinamico(PALETA_CLARA.warning, PALETA_OSCURO.warning, 'rutaWarning'),
  warningBg: colorDinamico(PALETA_CLARA.warningBg, PALETA_OSCURO.warningBg, 'rutaWarningBg'),
  onPrimary: colorDinamico(PALETA_CLARA.onPrimary, PALETA_OSCURO.onPrimary, 'rutaOnPrimary'),
  onPrimarySoft: colorDinamico(PALETA_CLARA.onPrimarySoft, PALETA_OSCURO.onPrimarySoft, 'rutaOnPrimarySoft'),
  primarySoftText: colorDinamico(PALETA_CLARA.primarySoftText, PALETA_OSCURO.primarySoftText, 'rutaPrimarySoftText'),
  overlay: colorDinamico(PALETA_CLARA.overlay, PALETA_OSCURO.overlay, 'rutaOverlay'),
  overlayLight: colorDinamico(PALETA_CLARA.overlayLight, PALETA_OSCURO.overlayLight, 'rutaOverlayLight'),
  overlayFuerte: colorDinamico(PALETA_CLARA.overlayFuerte, PALETA_OSCURO.overlayFuerte, 'rutaOverlayFuerte'),
  handle: colorDinamico(PALETA_CLARA.handle, PALETA_OSCURO.handle, 'rutaHandle'),
  statusBlue: colorDinamico(PALETA_CLARA.statusBlue, PALETA_OSCURO.statusBlue, 'rutaStatusBlue'),
  mapaOcupacion: colorDinamico(PALETA_CLARA.mapaOcupacion, PALETA_OSCURO.mapaOcupacion, 'rutaMapaOcupacion'),
  mapaCamino: colorDinamico(PALETA_CLARA.mapaCamino, PALETA_OSCURO.mapaCamino, 'rutaMapaCamino'),
  mapaSendero: colorDinamico(PALETA_CLARA.mapaSendero, PALETA_OSCURO.mapaSendero, 'rutaMapaSendero'),
  sheetBackground: colorDinamico(PALETA_CLARA.sheetBackground, PALETA_OSCURO.sheetBackground, 'rutaSheetBackground'),
  mapChrome: colorDinamico(PALETA_CLARA.mapChrome, PALETA_OSCURO.mapChrome, 'rutaMapChrome'),
  mapChromeText: colorDinamico(PALETA_CLARA.mapChromeText, PALETA_OSCURO.mapChromeText, 'rutaMapChromeText'),
  mapTextMuted: colorDinamico(PALETA_CLARA.mapTextMuted, PALETA_OSCURO.mapTextMuted, 'rutaMapTextMuted'),
  seatOccupied: colorDinamico(PALETA_CLARA.seatOccupied, PALETA_OSCURO.seatOccupied, 'rutaSeatOccupied'),
  seatOccupiedBorder: colorDinamico(PALETA_CLARA.seatOccupiedBorder, PALETA_OSCURO.seatOccupiedBorder, 'rutaSeatOccupiedBorder'),
  seatOccupiedText: colorDinamico(PALETA_CLARA.seatOccupiedText, PALETA_OSCURO.seatOccupiedText, 'rutaSeatOccupiedText'),
  disabledBg: colorDinamico(PALETA_CLARA.disabledBg, PALETA_OSCURO.disabledBg, 'rutaDisabledBg'),
  disabledText: colorDinamico(PALETA_CLARA.disabledText, PALETA_OSCURO.disabledText, 'rutaDisabledText'),
  successSoftBg: colorDinamico(PALETA_CLARA.successSoftBg, PALETA_OSCURO.successSoftBg, 'rutaSuccessSoftBg'),
  successSoftBorder: colorDinamico(PALETA_CLARA.successSoftBorder, PALETA_OSCURO.successSoftBorder, 'rutaSuccessSoftBorder'),
  successHighlight: colorDinamico(PALETA_CLARA.successHighlight, PALETA_OSCURO.successHighlight, 'rutaSuccessHighlight'),
  neutralSoftBg: colorDinamico(PALETA_CLARA.neutralSoftBg, PALETA_OSCURO.neutralSoftBg, 'rutaNeutralSoftBg'),
  primarySoftBorder: colorDinamico(PALETA_CLARA.primarySoftBorder, PALETA_OSCURO.primarySoftBorder, 'rutaPrimarySoftBorder'),
  primarySoftSurface: colorDinamico(PALETA_CLARA.primarySoftSurface, PALETA_OSCURO.primarySoftSurface, 'rutaPrimarySoftSurface'),
  overlayMedia: colorDinamico(PALETA_CLARA.overlayMedia, PALETA_OSCURO.overlayMedia, 'rutaOverlayMedia'),
  overlayDialog: colorDinamico(PALETA_CLARA.overlayDialog, PALETA_OSCURO.overlayDialog, 'rutaOverlayDialog'),
  overlayModal: colorDinamico(PALETA_CLARA.overlayModal, PALETA_OSCURO.overlayModal, 'rutaOverlayModal'),
  overlayMap: colorDinamico(PALETA_CLARA.overlayMap, PALETA_OSCURO.overlayMap, 'rutaOverlayMap'),
  overlayMediaVelo: colorDinamico(PALETA_CLARA.overlayMediaVelo, PALETA_OSCURO.overlayMediaVelo, 'rutaOverlayMediaVelo'),
  onPrimaryStrong: colorDinamico(PALETA_CLARA.onPrimaryStrong, PALETA_OSCURO.onPrimaryStrong, 'rutaOnPrimaryStrong'),
  reservationSoftSurface: colorDinamico(PALETA_CLARA.reservationSoftSurface, PALETA_OSCURO.reservationSoftSurface, 'rutaReservationSoftSurface'),
  amberText: colorDinamico(PALETA_CLARA.amberText, PALETA_OSCURO.amberText, 'rutaAmberText'),
  dangerBorder: colorDinamico(PALETA_CLARA.dangerBorder, PALETA_OSCURO.dangerBorder, 'rutaDangerBorder'),
  shadowColor: colorDinamico(PALETA_CLARA.shadowColor, PALETA_OSCURO.shadowColor, 'rutaShadowColor'),
  superficieTranslucida: 'rgba(255, 255, 255, 0.14)',
  onPrimaryOverlay12: 'rgba(255, 255, 255, 0.12)',
  onPrimaryOverlay16: 'rgba(255, 255, 255, 0.16)',
  onPrimaryOverlay18: 'rgba(255, 255, 255, 0.18)',
  onPrimaryOverlay20: 'rgba(255, 255, 255, 0.20)',
  onPrimaryOverlay28: 'rgba(255, 255, 255, 0.28)',
  onPrimaryOverlay35: 'rgba(255, 255, 255, 0.35)',
  onPrimaryOverlay42: 'rgba(255, 255, 255, 0.42)',
  onPrimaryOverlay85: 'rgba(255, 255, 255, 0.85)',
  mapDarkGeometry: '#18243A',
  mapDarkLabel: '#E4ECF8',
  mapDarkRoad: '#34445D',
  mapDarkWater: '#142E43',
  mapDarkPoi: '#26364F',
} as const;

/** Colores físicos y de ilustración: no representan estados de interfaz y no cambian con el tema. */
export const illustrationColors = {
  vehiclePaint: {
    pearl: '#F2F2EF',
    black: '#272A30',
    grey: '#7D828A',
    silver: '#B8BEC4',
    red: '#B92B32',
    burgundy: '#70283A',
    blue: '#285A91',
    green: '#347252',
    yellow: '#D9AF35',
    orange: '#E87524',
    brown: '#76543B',
    warmWhite: '#FFF8F3',
    glass: '#263746',
    outline: '#303946',
    light: '#FFF2CF',
    tailLight: '#C94B52',
    accent: '#C64E0A',
  },
  qr: { background: '#FFFFFF', foreground: '#111111', scanLine: '#C44500' },
  road: { divider: '#D7C9BB', asphalt: '#3A3733' },
  licensePlate: { background: '#FFFFFF', text: '#273243', stripe: '#1E40AF' },
  shareCard: { background: '#FFFFFF', softShadow: '#000000' },
} as const;

/** Estilos de mapa oscuro compartidos por las pantallas que usan react-native-maps. */
export const mapStyles: {
  claro: { elementType?: string; featureType?: string; stylers: { color: string }[] }[];
  oscuro: { elementType?: string; featureType?: string; stylers: { color: string }[] }[];
} = {
  claro: [
    { elementType: 'geometry', stylers: [{ color: '#F6F4F0' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#263247' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#FFFEFC' }] },
    { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#14213D' }] },
    { featureType: 'administrative.neighborhood', elementType: 'labels.text.fill', stylers: [{ color: '#A64B00' }] },
    { featureType: 'administrative.land_parcel', elementType: 'geometry.stroke', stylers: [{ color: '#E6E0D8' }] },
    { featureType: 'administrative.land_parcel', elementType: 'labels.text.fill', stylers: [{ color: '#5F6675' }] },
    { featureType: 'landscape.man_made', elementType: 'geometry', stylers: [{ color: '#F1EDE7' }] },
    { featureType: 'landscape.man_made.building', elementType: 'geometry.fill', stylers: [{ color: '#E9DFD2' }] },
    { featureType: 'landscape.man_made.building', elementType: 'geometry.stroke', stylers: [{ color: '#D6C7B7' }] },
    { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#F0F1EA' }] },
    { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#EFE9E0' }] },
    { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#DDEBE2' }] },
    { featureType: 'poi.business', elementType: 'labels.text.fill', stylers: [{ color: '#5F6675' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFEFC' }] },
    { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#5F6675' }] },
    { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#F1D9C3' }] },
    { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#E8B784' }] },
    { featureType: 'road.local', elementType: 'geometry', stylers: [{ color: '#FFFEFC' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#DCE4EF' }] },
  ],
  oscuro: [
    { elementType: 'geometry', stylers: [{ color: colors.mapDarkGeometry }] },
    { elementType: 'labels.text.fill', stylers: [{ color: colors.mapDarkLabel }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: colors.mapDarkGeometry }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: colors.mapDarkRoad }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: colors.mapDarkWater }] },
    { featureType: 'poi', elementType: 'geometry', stylers: [{ color: colors.mapDarkPoi }] },
  ],
};

/** Tokens de la experiencia de reserva (paleta clara exacta y contraste adaptado al tema oscuro). */
export const reservationColors = {
  background: colors.background,
  surface: colors.surface,
  ink: colors.ink,
  muted: colors.textMuted,
  line: colors.border,
  brand: colors.primary,
  brandLight: colors.primaryDark,
  brandSoft: colors.primaryTint,
  brandStart: colors.primaryAction,
  soft: colors.primarySoft,
  softSurface: colors.reservationSoftSurface,
  ok: colors.success,
  amber: colors.warning,
  amberText: colors.amberText,
  danger: colors.danger,
  dangerBg: colors.dangerBg,
  dangerBorder: colors.dangerBorder,
} as const;

/** Sombras suaves reutilizables (iOS: shadow*, Android: elevation). */
export const shadow = {
  card: {
    shadowColor: colors.shadowColor,
    shadowOpacity: 0.045,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  raised: {
    shadowColor: colors.shadowColor,
    shadowOpacity: 0.10,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
} as const;

/** Escala de espaciado (se adapta al ancho del dispositivo). */
export const spacing = {
  xs: escalar(4),
  sm: escalar(8),
  md: escalar(16),
  lg: escalar(24),
  smPlus: escalar(12),
  mdPlus: escalar(20),
  lgPlus: escalar(28),
  xl: escalar(32),
};

/** Dimensiones funcionales reutilizables para objetivos táctiles y controles. */
export const dimensions = {
  touchTarget: Math.max(44, escalar(44)),
  listRow: escalar(56),
  iconSurface: escalar(36),
  iconCompact: escalar(32),
  iconMedium: escalar(40),
  controlHeight: escalar(54),
  sheetHandleWidth: escalar(42),
  sheetHandleHeight: escalar(5),
  sheetRadius: escalar(24),
  mapPreviewHeight: escalar(220),
  buttonHeight: escalar(54),
  buttonCompactHeight: escalar(46),
  statusChipHeight: escalar(30),
  statusChipCompactHeight: escalar(26),
  emptyStateIcon: escalar(64),
  roleSelectorWidth: escalar(260),
  roleSelectorIconSize: escalar(15),
};

/** Radios de borde reutilizables. */
export const radius = {
  sm: escalar(8),
  md: escalar(14),
  lg: escalar(22),
  pill: 999,
};

/** Tamaños de fuente reutilizables. */
export const fontSize = {
  xs: escalar(12),
  sm: escalar(13),
  md: escalar(16),
  lg: escalar(20),
  xl: escalar(28),
  xxl: escalar(32),
};

/** Jerarquía tipográfica común. Se conserva la familia nativa hasta incorporar fuentes locales verificadas. */
export const typography = {
  display: { fontSize: escalar(34), lineHeight: escalar(40), fontWeight: '700' as const, letterSpacing: -1.1 },
  title: { fontSize: escalar(22), lineHeight: escalar(28), fontWeight: '700' as const, letterSpacing: -0.55 },
  heading: { fontSize: escalar(18), lineHeight: escalar(24), fontWeight: '700' as const, letterSpacing: -0.3 },
  body: { fontSize: escalar(15), lineHeight: escalar(22), fontWeight: '400' as const },
  label: { fontSize: escalar(14), lineHeight: escalar(19), fontWeight: '600' as const },
  caption: { fontSize: escalar(12), lineHeight: escalar(17), fontWeight: '500' as const },
  numeric: { fontVariant: ['tabular-nums'] as const },
};
