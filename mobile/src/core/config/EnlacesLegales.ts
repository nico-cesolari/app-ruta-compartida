// Archivo: mobile/src/core/config/EnlacesLegales.ts
// ¿Para qué sirve? Centraliza las direcciones públicas de los documentos legales.
// ¿Qué hace? Devuelve una URL HTTPS configurada o null para usar el documento interno.
import Constants from 'expo-constants';

export type DocumentoLegal = 'terminos' | 'privacidad';

interface EnlacesLegalesExpo {
  terminos?: unknown;
  privacidad?: unknown;
}

/** Acepta únicamente direcciones HTTPS públicas configuradas en Expo. */
function validarUrlLegal(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const url = valor.trim();
  if (!/^https:\/\/[^\s]+$/i.test(url)) return null;
  return url;
}

/** Resuelve el enlace solicitado sin inventar rutas públicas. */
export function obtenerUrlDocumentoLegal(documento: DocumentoLegal): string | null {
  const extra = Constants.expoConfig?.extra as
    | { enlacesLegales?: EnlacesLegalesExpo }
    | undefined;
  const enlaces = extra?.enlacesLegales;
  return validarUrlLegal(documento === 'terminos' ? enlaces?.terminos : enlaces?.privacidad);
}
