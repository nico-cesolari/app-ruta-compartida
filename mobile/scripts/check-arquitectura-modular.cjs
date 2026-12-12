#!/usr/bin/env node
// Archivo: mobile/scripts/check-arquitectura-modular.cjs
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const raiz = path.resolve(__dirname, '..', 'src', 'modules');
const errores = [];
const extensiones = new Set(['.ts', '.tsx']);

function archivosRecursivos(directorio) {
  if (!fs.existsSync(directorio)) return [];
  return fs.readdirSync(directorio, { withFileTypes: true }).flatMap(entrada => {
    const ruta = path.join(directorio, entrada.name);
    if (entrada.isDirectory()) return archivosRecursivos(ruta);
    return extensiones.has(path.extname(entrada.name)) ? [ruta] : [];
  });
}

function importsDe(contenido) {
  const declarados = [...contenido.matchAll(/(?:from\s*|import\s*\(|require\s*\()\s*['"]([^'"]+)['"]/g)]
    .map(match => match[1]);
  const efectosLaterales = [...contenido.matchAll(/\bimport\s*['"]([^'"]+)['"]/g)]
    .map(match => match[1]);
  return [...new Set([...declarados, ...efectosLaterales])];
}

function resolverImport(archivo, specifier) {
  if (specifier.startsWith('.')) {
    return path.posix.normalize(path.posix.join(
      path.relative(path.resolve(__dirname, '..', 'src'), path.dirname(archivo)).split(path.sep).join('/'),
      specifier,
    ));
  }
  return specifier.replace(/^@\//, '');
}

function validarLimitesEntreModulos(modulo, archivo, specifier) {
  const resuelto = resolverImport(archivo, specifier);
  const coincidencia = /(?:^|\/)modules\/([^/]+)(?:\/(.*))?$/.exec(resuelto);
  if (!coincidencia || coincidencia[1] === modulo) return;
  if (coincidencia[2]) {
    errores.push(path.relative(raiz, archivo) + ' accede al interior de modules/' + coincidencia[1] + ' mediante "' + specifier + '". Importá su index.ts público.');
  }
}

function validarDirectorioModulo(modulo, capa, prohibidos) {
  const directorio = path.join(raiz, modulo, capa);
  for (const archivo of archivosRecursivos(directorio)) {
    const contenido = fs.readFileSync(archivo, 'utf8');
    for (const origen of importsDe(contenido)) {
      const bloqueado = prohibidos.some(regla => regla.test(origen));
      if (bloqueado) {
        errores.push(path.relative(raiz, archivo) + ' importa "' + origen + '" desde una capa no permitida');
      }
      validarLimitesEntreModulos(modulo, archivo, origen);
    }
  }
}

if (!fs.existsSync(raiz)) {
  console.error('No existe src/modules. La arquitectura por módulos todavía no está inicializada.');
  process.exit(1);
}

const modulos = fs.readdirSync(raiz, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
for (const modulo of modulos) {
  if (!fs.existsSync(path.join(raiz, modulo, 'index.ts'))) {
    errores.push(modulo + ' no expone index.ts; cada módulo necesita una API pública.');
  }
}
for (const modulo of modulos) {
  const dependenciasProhibidas = {
    domain: [
      /^(react|react-native|expo(?:-|$)|axios)(?:\/|$)/,
      /(?:^|\/)application(?:\/|$)/,
      /(?:^|\/)presentation(?:\/|$)/,
      /(?:^|\/)data(?:\/|$)/,
      /(?:^|\/)di(?:\/|$)/,
    ],
    application: [
      /^(react|react-native|expo(?:-|$)|axios)(?:\/|$)/,
      /(?:^|\/)presentation(?:\/|$)/,
      /(?:^|\/)data(?:\/|$)/,
      /(?:^|\/)di(?:\/|$)/,
    ],
    data: [
      /(?:^|\/)application(?:\/|$)/,
      /(?:^|\/)presentation(?:\/|$)/,
      /(?:^|\/)di(?:\/|$)/,
    ],
    presentation: [
      /(?:^|\/)data(?:\/|$)/,
      /(?:^|\/)di(?:\/|$)/,
    ],
  };

  for (const [capa, prohibidos] of Object.entries(dependenciasProhibidas)) {
    validarDirectorioModulo(modulo, capa, prohibidos);
  }
}


/**
 * Fuera de los módulos, todo consumidor debe importar su index.ts público.
 * Todos los consumidores, incluida la raíz de composición, usan APIs públicas.
 */
const src = path.resolve(__dirname, '..', 'src');
function validarConsumidoresFueraDeModulos() {
  for (const archivo of archivosRecursivos(src)) {
    const relativo = path.relative(src, archivo).split(path.sep).join('/');
    if (relativo.startsWith('modules/')) continue;
    const contenido = fs.readFileSync(archivo, 'utf8');
    for (const specifier of importsDe(contenido)) {
      const resuelto = resolverImport(archivo, specifier);
      const coincidencia = /(?:^|\/)modules\/([^/]+)(?:\/(.*))?$/.exec(resuelto);
      if (coincidencia && coincidencia[2]) {
        errores.push(
          relativo + ' accede al interior de modules/' + coincidencia[1]
          + ' mediante "' + specifier + '". Importá la API pública de modules/' + coincidencia[1] + '.',
        );
      }
    }
  }
}

validarConsumidoresFueraDeModulos();

/**
 * Las pantallas son puntos de composición visual, no raíces de infraestructura.
 * El acceso al contenedor queda encapsulado en adaptadores/hooks de servicios.
 */
const directorioPantallas = path.join(src, 'presentation', 'screens');
for (const archivo of archivosRecursivos(directorioPantallas)) {
  const contenido = fs.readFileSync(archivo, 'utf8');
  const importaContenedor = importsDe(contenido).some(specifier =>
    /(?:^|\/)di\/container(?:\.[^/]*)?$/.test(resolverImport(archivo, specifier)),
  );
  if (importaContenedor || /\bcontainer\s*\./.test(contenido)) {
    errores.push(
      path.relative(src, archivo).split(path.sep).join('/')
      + ' accede directamente al contenedor; delegá la dependencia en un adaptador de servicios.',
    );
  }
}

/**
 * Los hooks de presentación no deben resolver dependencias desde el contenedor.
 * Solo los adaptadores con nombre *Servicios pueden conocer la raíz de composición.
 */
const directorioHooks = path.join(src, 'presentation', 'hooks');
for (const archivo of archivosRecursivos(directorioHooks)) {
  const nombre = path.basename(archivo);
  const esAdaptadorServicios = /^useServicios.*\.tsx?$/.test(nombre)
    || /^use.*Servicios\.tsx?$/.test(nombre);
  const contenido = fs.readFileSync(archivo, 'utf8');
  const rutaRelativa = path.relative(src, archivo).split(path.sep).join('/');

  const leeTokenDesdeAlmacenamientoComun =
    /container\s*\.\s*storage\s*\.\s*get\s*\(\s*(?:AppConfig\.tokenStorageKey|['"]token_sesion['"])\s*\)/.test(contenido);
  if (leeTokenDesdeAlmacenamientoComun) {
    errores.push(
      rutaRelativa
      + ' lee el token de sesión desde el almacenamiento general; usá leerTokenSesionSeguro().',
    );
  }

  if (esAdaptadorServicios) continue;

  const importaContenedor = importsDe(contenido).some(specifier =>
    /(?:^|\/)di\/container(?:\.[^/]*)?$/.test(resolverImport(archivo, specifier)),
  );
  if (importaContenedor || /\bcontainer\s*\./.test(contenido)) {
    errores.push(
      rutaRelativa
      + ' accede directamente al contenedor; inyectá las dependencias desde un adaptador *Servicios.',
    );
  }
}

if (errores.length) {
  console.error('Se encontraron violaciones de arquitectura modular:');
  errores.forEach(error => console.error(' - ' + error));
  process.exit(1);
}

console.log('Arquitectura modular verificada: ' + modulos.length + ' módulo(s); capas, dependencias entre módulos e importaciones públicas fuera de la raíz de composición respetadas.');
