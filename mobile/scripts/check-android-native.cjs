#!/usr/bin/env node
// Archivo: mobile/scripts/check-android-native.cjs
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

function blockAfter(source, marker) {
  const markerIndex = source.indexOf(marker);
  assert.notEqual(markerIndex, -1, `No se encontró el bloque ${marker.trim()}.`);
  const openIndex = source.indexOf('{', markerIndex);
  assert.notEqual(openIndex, -1, `Bloque inválido: ${marker.trim()}.`);

  let depth = 0;
  for (let index = openIndex; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(openIndex + 1, index);
    }
  }

  throw new Error(`El bloque ${marker.trim()} no tiene cierre.`);
}

const packageJson = JSON.parse(read('package.json'));
const appConfig = JSON.parse(read('app.json'));
const entrypoint = read('index.js');
const gradle = read('android/app/build.gradle');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const strings = read('android/app/src/main/res/values/strings.xml');
const androidPackage = appConfig.expo?.android?.package;
assert.ok(androidPackage, 'app.json debe declarar android.package.');
const mainApplicationPath = `android/app/src/main/java/${androidPackage.replace(/\./g, '/')}/MainApplication.kt`;
const mainApplication = read(mainApplicationPath);

assert.equal(packageJson.main, 'index.js', 'El entrypoint del paquete debe ser index.js.');
assert.match(
  entrypoint,
  /registerRootComponent\s*\(\s*App\s*\)/,
  'index.js debe registrar App mediante Expo registerRootComponent.'
);

const namespace = gradle.match(/namespace\s+["']([^"']+)["']/)?.[1];
const applicationId = gradle.match(/applicationId\s+["']([^"']+)["']/)?.[1];

assert.ok(namespace, 'Gradle debe declarar el namespace Android.');
assert.ok(applicationId, 'Gradle debe declarar applicationId.');
assert.ok(androidPackage, 'app.json debe declarar android.package.');
assert.equal(namespace, androidPackage, 'app.json y Gradle deben usar el mismo namespace.');
assert.equal(applicationId, androidPackage, 'app.json y Gradle deben usar el mismo applicationId.');
assert.match(mainApplication, new RegExp(`^\\s*package\\s+${androidPackage.replace(/\\./g, '\\.')}`, 'm'), 'MainApplication debe usar el paquete declarado en app.json.');

const mainActivityPath = `android/app/src/main/java/${namespace.replace(/\./g, '/')}/MainActivity.kt`;
const mainActivity = read(mainActivityPath);
assert.match(mainActivity, new RegExp(`^\\s*package\\s+${androidPackage.replace(/\\./g, '\\.')}`, 'm'), 'MainActivity debe usar el paquete declarado en app.json.');
const iosBundleIdentifier = appConfig.expo?.ios?.bundleIdentifier;
const iosProject = read('ios/RutaCompartida.xcodeproj/project.pbxproj');
assert.ok(iosBundleIdentifier, 'app.json debe declarar ios.bundleIdentifier.');
assert.match(iosProject, new RegExp(`PRODUCT_BUNDLE_IDENTIFIER = ${iosBundleIdentifier.replace(/\\./g, '\\.')};`), 'Xcode y app.json deben usar el mismo bundleIdentifier.');

const componentName = mainActivity.match(
  /override\s+fun\s+getMainComponentName\s*\(\s*\)\s*:\s*String\s*=\s*["']([^"']+)["']/
)?.[1];

assert.equal(
  componentName,
  'main',
  'MainActivity debe usar la misma AppKey que Expo registerRootComponent.'
);

const appName = appConfig.expo?.name;
const nativeAppName = strings.match(/<string\s+name=["']app_name["']>([^<]+)<\/string>/)?.[1]?.trim();
assert.ok(appName, 'app.json debe declarar el nombre visible de la app.');
assert.equal(nativeAppName, appName, 'El nombre visible de Android debe coincidir con app.json.');

assert.match(
  manifest,
  /android:usesCleartextTraffic=["']\$\{usesCleartextTraffic\}["']/,
  'El manifest debe conservar el placeholder explícito de tráfico HTTP.'
);
assert.doesNotMatch(
  mainApplication,
  /LiveLocationTrackingPackage/,
  'No debe registrarse el módulo GPS legado que guardaba tokens en preferencias de texto plano.'
);
assert.doesNotMatch(
  manifest,
  /LiveLocationTrackingService/,
  'El servicio GPS legado no debe permanecer declarado en el manifest.'
);
const defaultConfig = blockAfter(gradle, 'defaultConfig');
const buildTypes = blockAfter(gradle, 'buildTypes');
const debug = blockAfter(buildTypes, 'debug {');
const release = blockAfter(buildTypes, 'release {');

assert.match(
  defaultConfig,
  /usesCleartextTraffic\s*:\s*["']false["']/,
  'El valor base debe bloquear tráfico HTTP no cifrado.'
);
assert.match(
  debug,
  /manifestPlaceholders\s*\[\s*["']usesCleartextTraffic["']\s*\]\s*=\s*["']true["']/,
  'Solo debug puede habilitar HTTP para pruebas LAN locales.'
);
assert.match(
  release,
  /manifestPlaceholders\s*\[\s*["']usesCleartextTraffic["']\s*\]\s*=\s*["']false["']/,
  'Release debe bloquear siempre el tráfico HTTP no cifrado.'
);

console.log('Android OK: Expo AppKey, namespace, applicationId, nombre visible y política HTTP coherentes.');
