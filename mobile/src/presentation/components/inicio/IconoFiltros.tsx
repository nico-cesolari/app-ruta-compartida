// Archivo: mobile/src/presentation/components/inicio/IconoFiltros.tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors } from '../../../core/theme/design-system';

/** Ícono de ajustes: tres líneas horizontales con sus controles. */
export function IconoFiltros() {
  return <Ionicons name="options-outline" size={19} color={colors.ink} />;
}
