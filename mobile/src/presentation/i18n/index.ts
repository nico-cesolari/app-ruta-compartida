// Archivo: mobile/src/presentation/i18n/index.ts
import { traduccionesEsAr } from './es-AR';
import { traduccionesEn } from './en';
import { traduccionesPtBr } from './pt-BR';

export const traducciones = {
  'es-AR': traduccionesEsAr,
  en: traduccionesEn,
  'pt-BR': traduccionesPtBr,
} as const;

export type { IdiomaApp, ClaveIdioma } from './tipos';
