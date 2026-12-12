// Archivo: mobile/src/modules/soporte/presentation/InformacionDispositivo.ts
/** Datos del dispositivo que acompañan a un reporte de soporte. */
import { Platform } from 'react-native';

export const VERSION_APP = '1.0.0';

export function modeloDispositivo(): string {
  const datos = Platform.constants as unknown as {
    Model?: string;
    Brand?: string;
    Manufacturer?: string;
    systemName?: string;
    interfaceIdiom?: string;
  };
  if (Platform.OS === 'android') {
    return [datos.Manufacturer, datos.Brand, datos.Model].filter(Boolean).join(' ') || 'No disponible';
  }
  return [datos.Model, datos.systemName, datos.interfaceIdiom].filter(Boolean).join(' · ')
    || `${Platform.OS} ${String(Platform.Version)}`;
}

export function sistemaOperativo(): string {
  return `${Platform.OS}; versión: ${String(Platform.Version)}`;
}
