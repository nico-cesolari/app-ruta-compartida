/**
 * Archivo: mobile/src/core/utils/preferenciasInicio.ts
 * Responsabilidad: Abstrae capacidad transversal («preferencias inicio»).
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: esconder SDK concretos detrás de contratos.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ModoColor = 'claro' | 'oscuro';

export interface PreferenciasInicio {
  /** Radio máximo para destacar viajes cercanos cuando el GPS y las coordenadas estén disponibles. */
  radioBusquedaKm: number;
  /** Preferencia visual persistente de la aplicación. */
  modoColor: ModoColor;
}

const CLAVE_PREFERENCIAS = '@ruta-compartida/preferencias-inicio';
export const RADIOS_BUSQUEDA_KM = [5, 10, 25, 50, 100] as const;
export const PREFERENCIAS_INICIO_DEFAULT: PreferenciasInicio = {
  radioBusquedaKm: 25,
  modoColor: 'claro',
};

function normalizarRadio(valor: unknown): number {
  return typeof valor === 'number' && RADIOS_BUSQUEDA_KM.some(radio => radio === valor)
    ? valor
    : PREFERENCIAS_INICIO_DEFAULT.radioBusquedaKm;
}

/** Lee preferencias actuales y permite recuperar instalaciones con el formato anterior. */
export async function obtenerPreferenciasInicio(): Promise<PreferenciasInicio> {
  try {
    const almacenado = await AsyncStorage.getItem(CLAVE_PREFERENCIAS);
    if (!almacenado) return { ...PREFERENCIAS_INICIO_DEFAULT };

    const decodificado: unknown = JSON.parse(almacenado);
    if (!decodificado || typeof decodificado !== 'object') {
      return { ...PREFERENCIAS_INICIO_DEFAULT };
    }

    const datos = decodificado as Record<string, unknown>;
    return {
      radioBusquedaKm: normalizarRadio(datos.radioBusquedaKm),
      modoColor: datos.modoColor === 'oscuro' ? 'oscuro' : 'claro',
    };
  } catch {
    return { ...PREFERENCIAS_INICIO_DEFAULT };
  }
}

/** Guarda preferencias de búsqueda y presentación en el dispositivo. */
export async function guardarPreferenciasInicio(preferencias: PreferenciasInicio): Promise<void> {
  await AsyncStorage.setItem(
    CLAVE_PREFERENCIAS,
    JSON.stringify({
      radioBusquedaKm: normalizarRadio(preferencias.radioBusquedaKm),
      modoColor: preferencias.modoColor === 'oscuro' ? 'oscuro' : 'claro',
    }),
  );
}
