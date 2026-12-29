// Archivo: mobile/plugins/withGoogleSignInAppDelegate.js
/** Reenvía a Google los retornos OAuth que iOS entrega al ciclo de vida de escenas de Expo. */
const { withAppDelegate, withEntitlementsPlist } = require('@expo/config-plugins');

const METODO_GOOGLE = `  public override func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    GIDSignIn.sharedInstance.handle(url)
      || super.application(app, open: url, options: options)
  }`;

module.exports = function withGoogleSignInAppDelegate(config) {
  config = withAppDelegate(config, mod => {
    if (mod.modResults.language !== 'swift') return mod;

    let contents = mod.modResults.contents;
    const importExpo = 'internal import Expo\n';
    if (!contents.includes('import GoogleSignIn')) {
      if (!contents.includes(importExpo)) {
        throw new Error(
          '[GoogleAuth] No se encontró el import de Expo en AppDelegate.swift. Revisá la plantilla nativa antes de compilar.',
        );
      }
      contents = contents.replace(importExpo, `${importExpo}import GoogleSignIn\n`);
    }

    if (!contents.includes('GIDSignIn.sharedInstance.handle(url)')) {
      const cierreInicio = `    return super.application(application, didFinishLaunchingWithOptions: launchOptions)\n  }\n}`;
      if (!contents.includes(cierreInicio)) {
        throw new Error(
          '[GoogleAuth] No se encontró el punto de inserción esperado en AppDelegate.swift.',
        );
      }
      contents = contents.replace(
        cierreInicio,
        `    return super.application(application, didFinishLaunchingWithOptions: launchOptions)\n  }\n\n${METODO_GOOGLE}\n}`,
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });

  // Personal Team no admite push remoto, Apple Sign-In ni Associated Domains.
  if ((process.env.RUTA_COMPARTIDA_IOS_PERSONAL_TEAM ?? '').trim().toLowerCase() === 'true') {
    config = withEntitlementsPlist(config, mod => {
      delete mod.modResults['aps-environment'];
      delete mod.modResults['com.apple.developer.applesignin'];
      delete mod.modResults['com.apple.developer.associated-domains'];
      return mod;
    });
  }

  return config;
};
