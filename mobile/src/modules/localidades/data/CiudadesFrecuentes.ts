// Archivo: mobile/src/modules/localidades/data/CiudadesFrecuentes.ts
import type { LocalidadArgentina } from '../domain/LocalidadArgentina';

/**
 * Catálogo base para sugerencias rápidas del selector de localidades.
 * Se mantiene independiente de los mecanismos de entrada (teclado, voz o GPS).
 */
export const CIUDADES_FRECUENTES: LocalidadArgentina[] = [
  // Coordenadas de centros urbanos: se usan para sugerir paradas que realmente quedan cerca del trazado.
  { id: 'frecuente-leones', nombre: 'Leones', provincia: 'Córdoba', etiqueta: 'Leones, Córdoba', latitud: -32.66174, longitud: -62.29678 },
  { id: 'frecuente-marcos-juarez', nombre: 'Marcos Juárez', provincia: 'Córdoba', etiqueta: 'Marcos Juárez, Córdoba', latitud: -32.6977, longitud: -62.1065 },
  { id: 'frecuente-bell-ville', nombre: 'Bell Ville', provincia: 'Córdoba', etiqueta: 'Bell Ville, Córdoba', latitud: -32.62591, longitud: -62.68873 },
  { id: 'frecuente-morrison', nombre: 'Morrison', provincia: 'Córdoba', etiqueta: 'Morrison, Córdoba', latitud: -32.5934, longitud: -62.8347 },
  { id: 'frecuente-villa-maria', nombre: 'Villa María', provincia: 'Córdoba', etiqueta: 'Villa María, Córdoba', latitud: -32.40751, longitud: -63.24016 },
  { id: 'frecuente-tio-pujio', nombre: 'Tío Pujio', provincia: 'Córdoba', etiqueta: 'Tío Pujio, Córdoba', latitud: -32.2873, longitud: -63.3547 },
  { id: 'frecuente-james-craik', nombre: 'James Craik', provincia: 'Córdoba', etiqueta: 'James Craik, Córdoba', latitud: -32.1618, longitud: -63.4751 },
  { id: 'frecuente-oncativo', nombre: 'Oncativo', provincia: 'Córdoba', etiqueta: 'Oncativo, Córdoba', latitud: -31.9134, longitud: -63.6826 },
  { id: 'frecuente-pilar-cordoba', nombre: 'Pilar', provincia: 'Córdoba', etiqueta: 'Pilar, Córdoba', latitud: -31.6807, longitud: -63.8806 },
  { id: 'frecuente-cordoba', nombre: 'Córdoba', provincia: 'Córdoba', etiqueta: 'Córdoba', latitud: -31.417743, longitud: -64.189601 },
  { id: 'frecuente-rosario', nombre: 'Rosario', provincia: 'Santa Fe', etiqueta: 'Rosario, Santa Fe', latitud: -32.94682, longitud: -60.63932 },
  { id: 'frecuente-buenos-aires', nombre: 'Buenos Aires', provincia: 'Buenos Aires', etiqueta: 'Buenos Aires', latitud: -34.6037, longitud: -58.3816 },
];
