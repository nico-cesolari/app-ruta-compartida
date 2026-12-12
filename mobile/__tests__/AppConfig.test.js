// Archivo: mobile/__tests__/AppConfig.test.js
const configurarExpo = require('../app.config');

describe('configuración Expo por ambiente', () => {
  const webOriginal = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const iosOriginal = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

  afterEach(() => {
    if (webOriginal === undefined) delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    else process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = webOriginal;
    if (iosOriginal === undefined) delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
    else process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = iosOriginal;
  });

  it('mantiene el scheme de la app y deriva el callback de Google desde el client ID iOS', () => {
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web.apps.googleusercontent.com';
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = 'ios.apps.googleusercontent.com';

    const resultado = configurarExpo({
      config: {
        scheme: ['rutacompartida', 'com.googleusercontent.apps.legacy'],
        extra: { entorno: 'test' },
      },
    });

    expect(resultado.scheme).toEqual([
      'rutacompartida',
      'com.googleusercontent.apps.ios',
    ]);
    expect(resultado.extra).toEqual({
      entorno: 'test',
      googleOAuth: {
        webClientId: 'web.apps.googleusercontent.com',
        iosClientId: 'ios.apps.googleusercontent.com',
      },
    });
  });

  it('no agrega schemes de Google cuando no hay client ID iOS configurado', () => {
    delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

    const resultado = configurarExpo({
      config: { scheme: 'rutacompartida', extra: {} },
    });

    expect(resultado.scheme).toEqual(['rutacompartida']);
    expect(resultado.extra.googleOAuth).toEqual({
      webClientId: '',
      iosClientId: '',
    });
  });
});
