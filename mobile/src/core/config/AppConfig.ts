/**
 * Archivo: mobile/src/core/config/AppConfig.ts
 * Responsabilidad: Abstrae capacidad transversal «app config».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { resolverUrlBase } from './ResolverUrlBase';

const PREFIJO_MOBILE_GATEWAY = '/mobile';

const hostUri = Constants.expoConfig?.hostUri
  ?? (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
    .manifest2?.extra?.expoGo?.debuggerHost;

type GoogleOAuthConfig = { webClientId?: string; iosClientId?: string };

const googleOAuth = Constants.expoConfig?.extra?.googleOAuth as GoogleOAuthConfig | undefined;

type AuthConfig = { appleSignInEnabled?: boolean };
const authConfig = Constants.expoConfig?.extra?.auth as AuthConfig | undefined;

/** Única fuente de configuración de backend, OAuth y red para la app móvil. */
export const AppConfig = {
  apiBaseUrl: resolverUrlBase({
    urlExplicita: process.env.EXPO_PUBLIC_API_BASE_URL,
    hostUri,
    plataforma: Platform.OS,
    desarrollo: __DEV__,
  }),
  appVersion: Constants.expoConfig?.version?.trim() || 'unknown',
  appPlatform: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
  mobileGatewayPrefix: PREFIJO_MOBILE_GATEWAY,
  timeoutMs: 10000,
  tokenStorageKey: 'token_sesion',
  refreshTokenStorageKey: 'refresh_token_sesion',
  google: {
    webClientId: googleOAuth?.webClientId?.trim() ?? '',
    iosClientId: googleOAuth?.iosClientId?.trim() ?? '',
  },
  auth: {
    appleSignInEnabled: authConfig?.appleSignInEnabled !== false,
  },
} as const;
