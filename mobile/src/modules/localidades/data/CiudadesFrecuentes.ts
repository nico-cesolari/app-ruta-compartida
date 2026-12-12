// Archivo: mobile/src/modules/localidades/data/CiudadesFrecuentes.ts
import type { LocalidadArgentina } from '../domain/LocalidadArgentina';

/**
 * Catálogo base para sugerencias rápidas del selector de localidades.
 * Se mantiene independiente de los mecanismos de entrada (teclado, voz o GPS).
 */
export const CIUDADES_FRECUENTES: LocalidadArgentina[] = [
  // Coordenadas aproximadas del centro urbano: permiten ubicar viajes elegidos desde sugerencias rápidas.
  { id: 'frecuente-leones', nombre: 'Leones', provincia: 'Córdoba', etiqueta: 'Leones, Córdoba', latitud: -32.66174, longitud: -62.29678 },
  { id: 'frecuente-villa-maria', nombre: 'Villa María', provincia: 'Córdoba', etiqueta: 'Villa María, Córdoba', latitud: -32.40751, longitud: -63.24016 },
  { id: 'frecuente-cordoba', nombre: 'Córdoba', provincia: 'Córdoba', etiqueta: 'Córdoba', latitud: -31.417743, longitud: -64.189601 },
  { id: 'frecuente-bell-ville', nombre: 'Bell Ville', provincia: 'Córdoba', etiqueta: 'Bell Ville, Córdoba', latitud: -32.62591, longitud: -62.68873 },
  { id: 'frecuente-rosario', nombre: 'Rosario', provincia: 'Santa Fe', etiqueta: 'Rosario, Santa Fe', latitud: -32.94682, longitud: -60.63932 },
  { id: 'frecuente-buenos-aires', nombre: 'Buenos Aires', provincia: 'Buenos Aires', etiqueta: 'Buenos Aires', latitud: -34.6037, longitud: -58.3816 },
];
