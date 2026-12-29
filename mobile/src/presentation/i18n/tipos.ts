// Archivo: mobile/src/presentation/i18n/tipos.ts
import type { traduccionesEsAr } from './es-AR';

export type IdiomaApp = 'es-AR' | 'en' | 'pt-BR';
export type ClaveIdioma = keyof typeof traduccionesEsAr;
export type DiccionarioIdioma = Record<ClaveIdioma, string>;
