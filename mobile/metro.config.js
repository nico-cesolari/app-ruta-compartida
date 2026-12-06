/**
 * Archivo: mobile/metro.config.js
 * Responsabilidad: Configura Metro desde la raíz única de la app móvil.
 * Diseño de sistemas: Configuración declarativa del empaquetador compartido por iOS y Android.
 * Principio SOLID: SRP: mantiene las reglas de resolución y assets en un solo lugar.
 */
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const nodeModulesRoot = path.resolve(projectRoot, 'node_modules');
const reanimatedSemverRoot = path.join(
  nodeModulesRoot,
  'react-native-reanimated/node_modules/semver',
);
const config = getDefaultConfig(projectRoot);

config.resolver.disableHierarchicalLookup = false;
config.resolver.nodeModulesPaths = [nodeModulesRoot];
config.resolver.extraNodeModules = {
  ...(config.resolver.extraNodeModules || {}),
  semver: reanimatedSemverRoot,
};

// Excluir artefactos temporales de Xcode del grafo de Metro.
config.resolver.blockList = [
  ...(Array.isArray(config.resolver.blockList) ? config.resolver.blockList : []),
  /\/ios\/build\/ios-simulator\/.*/,
];

// SVG se empaqueta como asset estático y se resuelve con expo-asset + SvgCssUri.
config.resolver.assetExts = [...new Set([
  ...(config.resolver.assetExts || []),
  'svg',
  'glb',
])];
config.resolver.sourceExts = [...new Set([
  ...(config.resolver.sourceExts || []).filter(extension => extension !== 'svg'),
])];

module.exports = config;
