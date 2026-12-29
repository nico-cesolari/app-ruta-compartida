// Archivo: mobile/app.config.js
/**
 * Configuración dinámica de Expo por ambiente.
 * Solo expone identificadores OAuth y el dominio público de enlaces asociados.
 */
function validarUrlLegal(valor) {
  const url = (valor ?? '').trim();
  return /^https:\/\/[^\s]+$/i.test(url) ? url : '';
}

module.exports = ({ config }) => {
  const webClientId = (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '').trim();
  const iosClientId = (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || process.env.GOOGLE_CLIENT_ID_IOS || '').trim();
  const googleMapsAndroidApiKey = (process.env.GOOGLE_MAPS_ANDROID_API_KEY ?? process.env.GOOGLE_MAPS_API_KEY ?? '').trim();
  const googleMapsIosApiKey = (process.env.GOOGLE_MAPS_IOS_API_KEY ?? '').trim();
  const dominioEntrada = (process.env.EXPO_PUBLIC_APP_LINK_DOMAIN ?? '').trim();
  const urlTerminos = validarUrlLegal(process.env.EXPO_PUBLIC_TERMINOS_URL);
  const urlPrivacidad = validarUrlLegal(process.env.EXPO_PUBLIC_PRIVACIDAD_URL);
  const dominioSinProtocolo = dominioEntrada.startsWith('https://')
    ? dominioEntrada.slice(8)
    : dominioEntrada.startsWith('http://')
      ? dominioEntrada.slice(7)
      : dominioEntrada;
  const dominioEnlaces = dominioSinProtocolo.split('/')[0];
  const dominioValido = /^[a-z0-9.-]+$/i.test(dominioEnlaces)
    ? dominioEnlaces
    : '';
  const sufijoGoogle = '.apps.googleusercontent.com';
  const iosUrlScheme = iosClientId
    ? 'com.googleusercontent.apps.' + (
        iosClientId.endsWith(sufijoGoogle)
          ? iosClientId.slice(0, -sufijoGoogle.length)
          : iosClientId
      )
    : '';
  // Build local para Personal Team: omite capacidades de pago no necesarias para probar Google.
  const personalTeamLocal =
    (process.env.RUTA_COMPARTIDA_IOS_PERSONAL_TEAM ?? '').trim().toLowerCase() === 'true';
  const appleSignInHabilitado = !personalTeamLocal
    && (process.env.RUTA_COMPARTIDA_APPLE_SIGN_IN_HABILITADO ?? 'true').trim().toLowerCase() !== 'false';

  const pluginsBase = Array.isArray(config.plugins) ? config.plugins : [];
  const plugins = [
    ...pluginsBase,
    'expo-dev-client',
    './plugins/withGoogleSignInAppDelegate',
    ['react-native-nitro-google-auth', { iosUrlScheme }],
    ['expo-build-properties', { ios: { useFrameworks: 'dynamic' } }],
    ['react-native-maps', {
      iosGoogleMapsApiKey: googleMapsIosApiKey,
      androidGoogleMapsApiKey: googleMapsAndroidApiKey,
    }],
  ];
  const intentFilters = dominioValido
    ? [
        ...((config.android?.intentFilters ?? [])),
        {
          action: 'VIEW',
          autoVerify: true,
          data: [{
            scheme: 'https',
            host: dominioValido,
            pathPrefix: '/auth/reset-password/',
          }],
          category: ['BROWSABLE', 'DEFAULT'],
        },
        {
          action: 'VIEW',
          autoVerify: true,
          data: [{
            scheme: 'https',
            host: dominioValido,
            pathPrefix: '/viajes-compartidos',
          }],
          category: ['BROWSABLE', 'DEFAULT'],
        },
      ]
    : (config.android?.intentFilters ?? []);

  return {
    ...config,
    orientation: 'portrait',
    plugins,
    ios: {
      ...config.ios,
      usesAppleSignIn: appleSignInHabilitado,
      associatedDomains: personalTeamLocal
        ? []
        : dominioValido
          ? [...new Set([...(config.ios?.associatedDomains ?? []), `applinks:${dominioValido}`])]
          : (config.ios?.associatedDomains ?? []),
    },
    android: {
      ...config.android,
      // FCM: archivo secreto provisto por EAS (variable GOOGLE_SERVICES_JSON).
      ...(process.env.GOOGLE_SERVICES_JSON
        ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON }
        : {}),
      intentFilters,
    },
    extra: {
      ...config.extra,
      googleOAuth: { webClientId, iosClientId },
      auth: {
        appleSignInEnabled: appleSignInHabilitado,
        personalTeamLocal,
      },
      googleMaps: {
        iosConfigurado: Boolean(googleMapsIosApiKey),
        androidConfigurado: Boolean(googleMapsAndroidApiKey),
      },
      appLinks: { domain: dominioValido },
      enlacesLegales: { terminos: urlTerminos, privacidad: urlPrivacidad },
    },
  };
};
