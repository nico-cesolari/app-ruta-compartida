/**
 * Archivo: mobile/src/core/theme/motion.ts
 * Responsabilidad: Define tokens visuales («motion»).
 * Diseño de sistemas: Design System / Design Tokens.
 * Principio SOLID: Consistencia visual centralizada.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
// Archivo: src/core/theme/motion.ts
import { Easing } from 'react-native-reanimated';
export const motion = {
  duration: { fast: 150, base: 220, slow: 320 },
  easing: { enter: Easing.out(Easing.cubic), exit: Easing.in(Easing.cubic), standard: Easing.bezier(0.2, 0, 0, 1) },
  spring: { damping: 22, stiffness: 260, mass: 0.8 },
};