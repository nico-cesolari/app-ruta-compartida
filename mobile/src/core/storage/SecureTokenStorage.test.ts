// Archivo: mobile/src/core/storage/SecureTokenStorage.test.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { SecureTokenStorage, leerTokenSesionSeguro } from './SecureTokenStorage';

jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK: 'after-first-unlock',
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    multiGet: jest.fn(),
    multiSet: jest.fn(),
    multiRemove: jest.fn(),
    clear: jest.fn(),
  },
}));

const secureGet = SecureStore.getItemAsync as jest.MockedFunction<typeof SecureStore.getItemAsync>;
const secureSet = SecureStore.setItemAsync as jest.MockedFunction<typeof SecureStore.setItemAsync>;
const secureDelete = SecureStore.deleteItemAsync as jest.MockedFunction<typeof SecureStore.deleteItemAsync>;
const legacyGet = AsyncStorage.getItem as jest.MockedFunction<typeof AsyncStorage.getItem>;
const legacyRemove = AsyncStorage.removeItem as jest.MockedFunction<typeof AsyncStorage.removeItem>;

describe('SecureTokenStorage', () => {
  let storage: SecureTokenStorage;

  beforeEach(() => {
    jest.clearAllMocks();
    storage = new SecureTokenStorage();
    secureGet.mockResolvedValue(null);
    secureSet.mockResolvedValue(undefined);
    secureDelete.mockResolvedValue(undefined);
    legacyGet.mockResolvedValue(null);
    legacyRemove.mockResolvedValue(undefined);
  });

  it('prefiere el token seguro y no consulta AsyncStorage', async () => {
    secureGet.mockResolvedValue('jwt-seguro');

    await expect(storage.get('token_sesion')).resolves.toBe('jwt-seguro');
    expect(legacyGet).not.toHaveBeenCalled();
  });

  it('expone la lectura de sesión compartida desde SecureStore', async () => {
    secureGet.mockResolvedValue('jwt-seguro');

    await expect(leerTokenSesionSeguro()).resolves.toBe('jwt-seguro');
    expect(secureGet).toHaveBeenCalledWith('ruta_compartida_token_sesion');
    expect(legacyGet).not.toHaveBeenCalled();
  });

  it('migra el token legado y elimina la copia en texto plano', async () => {
    legacyGet.mockResolvedValue('jwt-legado');

    await expect(storage.get('token_sesion')).resolves.toBe('jwt-legado');
    expect(secureSet).toHaveBeenCalledWith(
      'ruta_compartida_token_sesion',
      'jwt-legado',
      { keychainAccessible: 'after-first-unlock' },
    );
    expect(legacyRemove).toHaveBeenCalledWith('ruta_compartida:token_sesion');
  });

  it('no falla una sesión ya guardada de forma segura si la limpieza legada falla', async () => {
    legacyRemove.mockRejectedValue(new Error('AsyncStorage no disponible'));

    await expect(storage.set('token_sesion', 'jwt-seguro')).resolves.toBeUndefined();

    secureGet.mockResolvedValue('jwt-seguro');
    await expect(storage.get('token_sesion')).resolves.toBe('jwt-seguro');
    expect(secureSet).toHaveBeenCalledWith(
      'ruta_compartida_token_sesion',
      'jwt-seguro',
      { keychainAccessible: 'after-first-unlock' },
    );
  });

  it('no elimina la copia antigua si SecureStore no puede escribirla', async () => {
    legacyGet.mockResolvedValue('jwt-legado');
    secureSet.mockRejectedValue(new Error('Keychain no disponible'));

    await expect(storage.get('token_sesion')).rejects.toThrow('Keychain no disponible');
    expect(legacyRemove).not.toHaveBeenCalled();
  });

  it('elimina el token de ambos almacenes al cerrar sesión', async () => {
    await storage.remove('token_sesion');

    expect(secureSet).toHaveBeenCalledWith(
      'ruta_compartida_token_sesion',
      '__ruta_compartida_credencial_revocada_v1__',
      { keychainAccessible: 'after-first-unlock' },
    );
    expect(legacyRemove).toHaveBeenCalledWith('ruta_compartida:token_sesion');
    expect(secureDelete).toHaveBeenCalledWith('ruta_compartida_token_sesion');
  });

  it('no recupera un token legado si falla su borrado después del logout', async () => {
    legacyRemove.mockRejectedValue(new Error('AsyncStorage no disponible'));

    await expect(storage.remove('token_sesion')).resolves.toBeUndefined();

    secureGet.mockResolvedValue('__ruta_compartida_credencial_revocada_v1__');
    legacyGet.mockResolvedValue('jwt-legado');

    await expect(storage.get('token_sesion')).resolves.toBeNull();
    expect(legacyGet).not.toHaveBeenCalled();
    expect(legacyRemove).toHaveBeenCalledTimes(2);
    expect(secureDelete).not.toHaveBeenCalled();
  });
});
