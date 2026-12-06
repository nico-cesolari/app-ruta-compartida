/**
 * Archivo: mobile/babel.config.js
 * Responsabilidad: Configura Babel y el plugin de Worklets para el bundle móvil.
 * Diseño de sistemas: Configuración declarativa del pipeline de transformación.
 * Principio SOLID: SRP: concentra la transformación JavaScript/TypeScript.
 */
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // El plugin de Worklets debe quedar al final para Reanimated 4.
    plugins: ['react-native-worklets/plugin'],
  };
};
