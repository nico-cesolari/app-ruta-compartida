// Archivo: mobile/src/core/storage/SecureTokenStorage.ts
/**
 * Almacenamiento seguro de credenciales de sesión.
 *
 * El JWT se guarda en Keychain (iOS) / Android Keystore mediante SecureStore.
 * La primera lectura migra el token legado desde AsyncStorage y lo elimina
 * solo después de confirmar que la copia segura fue escrita correctamente.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type { KeyValueStorage } from './KeyValueStorage';

const PREFIJO_LEGADO = 'ruta_compartida:';
const PREFIJO_SEGURO = 'ruta_compartida_';
const CLAVE_TOKEN = 'token_sesion';
// La marca vive en Keychain/Keystore y evita resucitar un token legado si falla su borrado.
const VALOR_REVOCADO = '__ruta_compartida_credencial_revocada_v1__';
const OPCIONES_SEGURAS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK } as const;

export class SecureTokenStorage implements KeyValueStorage {
  private claveSegura(key: string): string {
    // SecureStore admite caracteres alfanuméricos, puntos, guiones y guiones bajos.
    return PREFIJO_SEGURO + key.replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  async get(key: string): Promise<string | null> {
    const claveSegura = this.claveSegura(key);
    const valorSeguro = await SecureStore.getItemAsync(claveSegura);
    const claveLegada = PREFIJO_LEGADO + key;

    if (valorSeguro === VALOR_REVOCADO) {
      // El logout ya revocó la credencial. Reintenta limpiar el dato legado,
      // pero nunca lo migra ni lo devuelve mientras exista la marca segura.
      try {
        await AsyncStorage.removeItem(claveLegada);
        await SecureStore.deleteItemAsync(claveSegura);
      } catch {
        // La marca queda en Keychain/Keystore para el siguiente intento.
      }
      return null;
    }
    if (valorSeguro !== null) {
      // La copia segura es la fuente de verdad; un fallo limpiando datos legados
      // no debe invalidar un login ya persistido correctamente.
      try {
        await AsyncStorage.removeItem(claveLegada);
      } catch {
        // Se reintentará en la siguiente lectura o en el cierre de sesión.
      }
      return valorSeguro;
    }

    const valorLegado = await AsyncStorage.getItem(claveLegada);
    if (valorLegado === null) return null;

    // Si SecureStore falla, la migración falla también: no se devuelve ni se
    // sigue usando silenciosamente una credencial que permanece en texto plano.
    await SecureStore.setItemAsync(claveSegura, valorLegado, OPCIONES_SEGURAS);
    try {
      await AsyncStorage.removeItem(claveLegada);
    } catch {
      // La copia en Keychain/Keystore ya está confirmada y pasa a ser autoritativa.
    }
    return valorLegado;
  }

  async set(key: string, value: string): Promise<void> {
    // Una sesión nueva reemplaza también cualquier marca de revocación previa.
    await SecureStore.setItemAsync(this.claveSegura(key), value, OPCIONES_SEGURAS);
    // Limpieza best-effort: SecureStore ya contiene el valor vigente.
    try {
      await AsyncStorage.removeItem(PREFIJO_LEGADO + key);
    } catch {
      // El valor legado no se leerá mientras exista la copia segura.
    }
  }

  async remove(key: string): Promise<void> {
    const claveSegura = this.claveSegura(key);
    let marcaEscrita = false;
    try {
      // Escribir primero la marca evita que un token legado vuelva a migrarse
      // si el proceso se interrumpe o AsyncStorage no puede borrar su copia.
      await SecureStore.setItemAsync(claveSegura, VALOR_REVOCADO, OPCIONES_SEGURAS);
      marcaEscrita = true;
    } catch {
      // Si no se puede escribir la marca, igualmente intentamos borrar ambos
      // almacenes, pero no fingimos que el logout fue completo si alguno falla.
    }

    try {
      await AsyncStorage.removeItem(PREFIJO_LEGADO + key);
    } catch (error) {
      if (marcaEscrita) return; // La marca bloquea la recuperación del secreto.
      throw error;
    }

    try {
      await SecureStore.deleteItemAsync(claveSegura);
    } catch (error) {
      if (!marcaEscrita) throw error;
      // Si falla el borrado, la marca continúa devolviendo null de forma segura.
    }
  }
}

export const secureTokenStorage = new SecureTokenStorage();

/** Acceso compartido por las tareas que Expo puede ejecutar fuera de la UI. */
export function leerTokenSesionSeguro(): Promise<string | null> {
  return secureTokenStorage.get(CLAVE_TOKEN);
}
