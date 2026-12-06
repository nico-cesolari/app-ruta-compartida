/**
 * Archivo: mobile/__mocks__/async-storage.js
 * Responsabilidad: Define configuración de herramientas («async storage»).
 * Diseño de sistemas: Configuración declarativa versionada.
 * Principio SOLID: SRP: un objetivo de configuración por archivo.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
/* global jest */
// Mock determinístico de AsyncStorage para Jest; evita dependencias de NativeModules.
const valores = new Map();

const fusionar = (clave, valor) => {
  const existente = valores.get(clave);
  try {
    const actual = existente == null ? {} : JSON.parse(existente);
    const nuevo = JSON.parse(valor);
    valores.set(clave, JSON.stringify({ ...actual, ...nuevo }));
  } catch {
    valores.set(clave, valor);
  }
};

const asyncStorage = {
  getItem: jest.fn(async clave => (valores.has(clave) ? valores.get(clave) : null)),
  setItem: jest.fn(async (clave, valor) => { valores.set(clave, valor); }),
  removeItem: jest.fn(async clave => { valores.delete(clave); }),
  mergeItem: jest.fn(async (clave, valor) => fusionar(clave, valor)),
  clear: jest.fn(async () => { valores.clear(); }),
  getAllKeys: jest.fn(async () => Array.from(valores.keys())),
  multiGet: jest.fn(async claves => claves.map(clave => [
    clave,
    valores.has(clave) ? valores.get(clave) : null,
  ])),
  multiSet: jest.fn(async pares => {
    pares.forEach(([clave, valor]) => valores.set(clave, valor));
  }),
  multiRemove: jest.fn(async claves => {
    claves.forEach(clave => valores.delete(clave));
  }),
  multiMerge: jest.fn(async pares => {
    pares.forEach(([clave, valor]) => fusionar(clave, valor));
  }),
};

// Admite importaciones por defecto y accesos por propiedades nombradas.
asyncStorage.default = asyncStorage;
asyncStorage.__esModule = true;

module.exports = asyncStorage;
