// Archivo: mobile/jest.setup.js
/**
 * Archivo: mobile-ios/jest.setup.js
 * Responsabilidad: Define configuración de herramientas («jest.setup»).
 * Diseño de sistemas: Configuración declarativa versionada.
 * Principio SOLID: SRP: un objetivo de configuración por archivo.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
jest.mock('expo-apple-authentication', () => ({
  // Valores equivalentes a los enums del módulo real para las pruebas Jest.
  AppleAuthenticationScope: {
    FULL_NAME: 0,
    EMAIL: 1,
  },
  AppleAuthenticationUserDetectionStatus: {
    UNSUPPORTED: 0,
    UNKNOWN: 1,
    LIKELY_REAL: 2,
  },
  isAvailableAsync: jest.fn(async () => true),
  signInAsync: jest.fn(async () => ({
    identityToken: 'token-apple-de-prueba',
    authorizationCode: null,
    email: null,
    fullName: null,
    realUserStatus: 0,
    state: null,
    user: 'usuario-apple-de-prueba',
  })),
}));
// Mocks de APIs de dispositivo: las pruebas no solicitan permisos reales ni abren diálogos del sistema.
// AsyncStorage se redirige mediante moduleNameMapper del jest.config.js compartido.
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);
jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => false),
  isEnrolledAsync: jest.fn(async () => false),
  authenticateAsync: jest.fn(async () => ({ success: false })),
}));
jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn(async () => false),
}));
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true, canAskAgain: true })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true, canAskAgain: true })),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { latitude: -32.4, longitude: -63.2, accuracy: 10 } })),
  watchPositionAsync: jest.fn(async () => ({ remove: jest.fn() })),
  Accuracy: { Balanced: 3, High: 4 },
}));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { MIN: 1, LOW: 2, DEFAULT: 3, HIGH: 4, MAX: 5 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => undefined),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[test]' })),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true, canAskAgain: true })),
}));
jest.mock('expo-image-picker', () => ({
  getMediaLibraryPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}));
jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(async (uri) => ({ uri, width: 400, height: 400, base64: '' })),
  SaveFormat: { JPEG: 'jpeg' },
}));
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}));
jest.mock('expo-sharing', () => ({
  shareAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-media-library', () => ({
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
  saveToLibraryAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn(async () => ({ type: 'cancel' })),
}));
jest.mock('expo-auth-session', () => ({
  makeRedirectUri: jest.fn(() => 'rutacompartida://auth'),
}));
jest.mock('react-native-view-shot', () => {
  const React = require('react');
  const { View } = require('react-native');
  const ViewShot = ({ children, ...props }) => React.createElement(View, props, children);
  return { __esModule: true, default: ViewShot };
});
jest.mock('lucide-react-native', () => new Proxy({}, {
  get(_target, nombre) {
    if (nombre === '__esModule') return true;
    return function IconoLucideDePrueba() { return null; };
  },
}));

// Los iconos de Expo cargan fuentes desde el registro de assets; en Jest solo importa su presencia.
jest.mock('@expo/vector-icons/Feather', () => ({
  __esModule: true,
  default: () => null,
}));

// Inicializa la implementación de Reanimated para las pruebas Jest.
require('react-native-reanimated').setUpTests();
// Un componente probado de forma aislada usa el tema claro si no hay TemaProvider.
jest.mock('./src/presentation/context/TemaContext', () => {
  const real = jest.requireActual('./src/presentation/context/TemaContext');
  const { PALETA_CLARA } = jest.requireActual('./src/core/theme/paletas');
  const porDefecto = {
    modoColor: 'claro',
    oscuro: false,
    palette: PALETA_CLARA,
    cambiarModoColor: async () => {},
    aplicarModoColor: () => {},
  };
  return {
    ...real,
    useTema: () => {
      try {
        return real.useTema();
      } catch {
        return porDefecto;
      }
    },
  };
});
