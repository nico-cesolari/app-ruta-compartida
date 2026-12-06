#!/bin/sh
# Archivo: mobile/docker-entrypoint.sh
# Responsabilidad: mantiene una instalación móvil completa y reproducible antes de iniciar procesos.
# Diseño de sistemas: bootstrap idempotente basado en package-lock.json y un volumen Docker dedicado.
# Principio SOLID: SRP; prepara dependencias y valida su resolución, sin ejecutar lógica de la app.
set -eu

cd /workspace/mobile

lock_hash="$(sha256sum package.json package-lock.json | sha256sum | awk '{ print $1 }')"
installed_hash="$(cat node_modules/.ruta-compartida-lock-hash 2>/dev/null || true)"

# Repara instalaciones parciales de plugins nativos utilizados por Expo.
if [ -d node_modules/expo-audio ] && {
  [ ! -f node_modules/expo-audio/app.plugin.js ] ||
  [ ! -f node_modules/expo-audio/plugin/build/withAudio.js ];
}; then
  echo "[mobile] La instalación de expo-audio está incompleta; se reinstalará."
  rm -rf node_modules/expo-audio
fi

# La existencia del hash no garantiza que cada paquete esté realmente presente.
# Comprobar también los icon packs usados por la interfaz evita iniciar Metro con
# dependencias ausentes en un volumen persistente parcialmente instalado.
if [ ! -x node_modules/.bin/expo ] ||
  [ ! -x node_modules/.bin/tsc ] ||
  [ ! -f node_modules/@types/react/index.d.ts ] ||
  [ ! -d node_modules/@react-three/fiber ] ||
  [ ! -d node_modules/three ] ||
  [ ! -d node_modules/@types/three ] ||
  [ ! -d node_modules/@testing-library/react-native ] ||
  [ ! -d node_modules/expo-brightness ] ||
  [ ! -d node_modules/expo-gl ] ||
  [ ! -d node_modules/expo-secure-store ] ||
  [ ! -d node_modules/react-native-nitro-google-auth ] ||
  [ ! -d node_modules/react-native-nitro-modules ] ||
  [ ! -f node_modules/@expo/vector-icons/package.json ] ||
  [ ! -f node_modules/lucide-react-native/package.json ] ||
  [ ! -f node_modules/expo-audio/app.plugin.js ] ||
  [ ! -f node_modules/expo-audio/plugin/build/withAudio.js ] ||
  [ ! -f node_modules/react-native-reanimated/node_modules/semver/functions/satisfies.js ] ||
  [ ! -f node_modules/react-native-reanimated/node_modules/semver/functions/prerelease.js ] ||
  [ ! -f node_modules/react-native-reanimated/node_modules/semver/ranges/outside.js ] ||
  [ "$lock_hash" != "$installed_hash" ]; then
  echo "[mobile] Instalación incompleta o desactualizada; ejecutando npm ci desde package-lock.json..."
  npm ci --include=dev --no-audit --no-fund
  lock_hash="$(sha256sum package.json package-lock.json | sha256sum | awk '{ print $1 }')"
  printf '%s\n' "$lock_hash" > node_modules/.ruta-compartida-lock-hash
fi

# Verifica exactamente los módulos que importa el catálogo de iconos restaurado.
if ! node -e "require.resolve('@expo/vector-icons/Feather'); require.resolve('@expo/vector-icons/FontAwesome'); require.resolve('lucide-react-native')" >/dev/null 2>&1; then
  echo "[mobile] ERROR: no se pueden resolver Feather, Font Awesome o Lucide después de npm ci." >&2
  echo "[mobile] Verificá mobile/package.json, mobile/package-lock.json y la instalación del volumen." >&2
  exit 1
fi

if [ ! -d node_modules/react-native-nitro-google-auth ] ||
  [ ! -d node_modules/react-native-nitro-modules ]; then
  echo "[mobile] ERROR: react-native-nitro-google-auth no quedó instalado." >&2
  echo "[mobile] El lockfile declara el SDK, pero la instalación del volumen Docker no lo contiene." >&2
  exit 1
fi

if ! node -e "require.resolve('react-native-nitro-google-auth')" >/dev/null 2>&1; then
  echo "[mobile] ERROR: Metro no puede resolver react-native-nitro-google-auth desde node_modules." >&2
  exit 1
fi

if [ ! -d node_modules/expo-secure-store ]; then
  echo "[mobile] ERROR: expo-secure-store no quedó instalado después de npm ci." >&2
  exit 1
fi

if [ ! -d node_modules/expo-audio ] ||
  [ ! -f node_modules/expo-audio/app.plugin.js ] ||
  [ ! -f node_modules/expo-audio/plugin/build/withAudio.js ]; then
  echo "[mobile] ERROR: expo-audio quedó incompleto después de npm ci." >&2
  exit 1
fi

if ! node -e "require.resolve('./node_modules/expo-audio/plugin/build/withAudio')" >/dev/null 2>&1; then
  echo "[mobile] ERROR: no se puede resolver el config plugin de expo-audio desde Node." >&2
  exit 1
fi

# Reanimated resuelve semver desde su script de validación; comprobar la copia anidada exacta.
if ! node <<'NODE'
const path = require('path');
const fs = require('fs');
const origin = path.resolve(
  'node_modules/react-native-reanimated/scripts/validate-worklets-version.js'
);
try {
  const pkgPath = path.resolve('node_modules/react-native-reanimated/node_modules/semver/package.json');
  const semverEntry = require.resolve('semver/functions/satisfies', {
    paths: [path.dirname(origin)],
  });
  const semver = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  require.resolve('semver/functions/prerelease', { paths: [path.dirname(origin)] });
  require.resolve('semver/ranges/outside', { paths: [path.dirname(origin)] });
  console.log('[mobile] Reanimated:', origin);
  console.log('[mobile] Reanimated semver:', semver.version, semverEntry);
} catch (error) {
  console.error('[mobile] ERROR: la instalación de Reanimated/semver 7 está incompleta.');
  console.error(error.message);
  process.exit(1);
}
NODE
then
  echo "[mobile] ERROR: las dependencias instaladas no superaron el chequeo de Reanimated." >&2
  exit 1
fi

echo "[mobile] Iconografía restaurada: Feather, Font Awesome y Lucide resueltos correctamente."

exec "$@"
