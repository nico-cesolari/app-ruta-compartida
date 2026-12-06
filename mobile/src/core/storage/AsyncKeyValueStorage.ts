/**
 * Archivo: mobile/src/core/storage/AsyncKeyValueStorage.ts
 * Responsabilidad: Abstrae capacidad transversal «async key value storage».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { KeyValueStorage } from './KeyValueStorage';

const PREFIJO = 'ruta_compartida:';

/** Almacenamiento namespaced compatible con la versión incluida en Expo Go. */
export class AsyncKeyValueStorage implements KeyValueStorage {
  async get(key: string): Promise<string | null> {
    return AsyncStorage.getItem(PREFIJO + key);
  }

  async set(key: string, value: string): Promise<void> {
    await AsyncStorage.setItem(PREFIJO + key, value);
  }

  async remove(key: string): Promise<void> {
    await AsyncStorage.removeItem(PREFIJO + key);
  }
}
