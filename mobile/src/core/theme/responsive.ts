/**
 * Archivo: mobile/src/core/theme/responsive.ts
 * Responsabilidad: Define tokens visuales («responsive»).
 * Diseño de sistemas: Design System / Design Tokens.
 * Principio SOLID: Consistencia visual centralizada.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import { Dimensions, PixelRatio } from 'react-native';

const ANCHO_BASE = 405; // referencia compacta para una interfaz algo más contenida
const { width, height } = Dimensions.get('window');
// Lado corto: el factor no cambia al rotar.
const ladoCorto = Math.min(width, height);
const factor = Math.min(Math.max(ladoCorto / ANCHO_BASE, 0.88), 1.0);

/** Escala un tamaño (fuente, padding, alto) según el ancho del dispositivo. */
export const escalar = (tamano: number): number =>
  Math.round(PixelRatio.roundToNearestPixel(tamano * factor));