// Archivo: mobile/src/presentation/components/asientos/CarroceriaVehiculo.tsx
/**
 * Responsabilidad: dibuja una carrocería común y sus detalles interiores.
 * La distribución de butacas llega resuelta desde LayoutAsientos y no altera esta silueta.
 */
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../../core/theme/theme';
import {
  ANCHO_BARRA_DIVISORIA,
  ANCHO_PLANO_REFERENCIA_X,
  CENTRO_BARRA_DIVISORIA_X,
} from './TiposAsientos';
import type { GeometriaPlanoVehiculo } from './ModeloSelectorAsientos';
import { styles } from './SelectorAsientos.styles';

interface Props {
  geometria: GeometriaPlanoVehiculo;
  extensionCarroceria: number;
}

export function CarroceriaVehiculo({ geometria, extensionCarroceria }: Props) {
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${ANCHO_PLANO_REFERENCIA_X} ${geometria.altoPlano}`}
      preserveAspectRatio="none" style={styles.carroceriaDibujo} pointerEvents="none">
      <Path
        d={`M103 4 C70 4 45 12 28 29 C12 45 6 66 6 92 V${318 + extensionCarroceria} C6 ${354 + extensionCarroceria} 13 ${377 + extensionCarroceria} 29 ${393 + extensionCarroceria} C44 ${404 + extensionCarroceria} 65 ${geometria.altoPlano} 103 ${geometria.altoPlano} C141 ${geometria.altoPlano} 162 ${404 + extensionCarroceria} 177 ${393 + extensionCarroceria} C193 ${377 + extensionCarroceria} 200 ${354 + extensionCarroceria} 200 ${318 + extensionCarroceria} V92 C200 66 194 45 178 29 C161 12 136 4 103 4Z`}
        fill={colors.surface} stroke={colors.border} strokeWidth={1.6} strokeLinejoin="round" />
      <Path
        d={`M${geometria.cabinaIzquierda + 14} ${geometria.cabinaSuperior} Q${geometria.cabinaIzquierda} ${geometria.cabinaSuperior} ${geometria.cabinaIzquierda} ${geometria.cabinaSuperior + 16} V${geometria.cabinaInferior - 18} Q${geometria.cabinaIzquierda} ${geometria.cabinaInferior} ${geometria.cabinaIzquierda + 17} ${geometria.cabinaInferior} H${geometria.cabinaDerecha - 17} Q${geometria.cabinaDerecha} ${geometria.cabinaInferior} ${geometria.cabinaDerecha} ${geometria.cabinaInferior - 18} V${geometria.cabinaSuperior + 16} Q${geometria.cabinaDerecha} ${geometria.cabinaSuperior} ${geometria.cabinaDerecha - 14} ${geometria.cabinaSuperior}Z`}
        fill={colors.background} stroke={colors.border} strokeWidth={1} strokeLinejoin="round" />
      <Path d="M70 17 Q103 13 136 17 L169 37 Q181 55 181 83 V104 H25 V83 Q25 55 37 37Z"
        fill={colors.primarySoft} stroke={colors.border} strokeWidth={1} strokeLinejoin="round" />
      <Path d="M28 105 Q103 101 178 105 L168 131 Q166 136 160 136 H46 Q40 136 38 131Z"
        fill={colors.background} stroke={colors.border} strokeWidth={1.1} strokeLinejoin="round" />
      <Path d="M23 140 Q103 137 183 140 L182 157 Q103 157 24 157Z"
        fill={colors.border} stroke={colors.border} strokeWidth={0.8} strokeLinejoin="round" />
      <Path
        d={`M${CENTRO_BARRA_DIVISORIA_X} 171 Q${CENTRO_BARRA_DIVISORIA_X + ANCHO_BARRA_DIVISORIA / 2} 171 ${CENTRO_BARRA_DIVISORIA_X + ANCHO_BARRA_DIVISORIA / 2} 181 V250 Q${CENTRO_BARRA_DIVISORIA_X + ANCHO_BARRA_DIVISORIA / 2} 259 ${CENTRO_BARRA_DIVISORIA_X} 259 Q${CENTRO_BARRA_DIVISORIA_X - ANCHO_BARRA_DIVISORIA / 2} 259 ${CENTRO_BARRA_DIVISORIA_X - ANCHO_BARRA_DIVISORIA / 2} 250 V181 Q${CENTRO_BARRA_DIVISORIA_X - ANCHO_BARRA_DIVISORIA / 2} 171 ${CENTRO_BARRA_DIVISORIA_X} 171Z`}
        fill={colors.background} stroke={colors.border} strokeWidth={0.9}
      />
      <Path
        d={`M${geometria.cabinaIzquierda + 4} ${Math.max(geometria.cabinaSuperior + 25, 159)} V${geometria.cabinaInferior - 20} M${geometria.cabinaDerecha - 4} ${Math.max(geometria.cabinaSuperior + 25, 159)} V${geometria.cabinaInferior - 20}`}
        fill="none" stroke={colors.border} strokeWidth={1} />
      <Path
        d={`M${geometria.cabinaIzquierda + 14} ${geometria.cabinaInferior} Q103 ${geometria.cabinaInferior - 3} ${geometria.cabinaDerecha - 14} ${geometria.cabinaInferior} L${geometria.cabinaDerecha - 3} ${geometria.cabinaInferior + 26} Q103 ${geometria.cabinaInferior + 32} ${geometria.cabinaIzquierda + 3} ${geometria.cabinaInferior + 26}Z`}
        fill={colors.background} stroke={colors.border} strokeWidth={1.1} strokeLinejoin="round" />
      <Path
        d={`M${geometria.cabinaIzquierda + 3} ${geometria.cabinaInferior + 26} H${geometria.cabinaDerecha - 3} L${geometria.cabinaDerecha - 12} ${geometria.altoPlano - 7} Q103 ${geometria.altoPlano - 1} ${geometria.cabinaIzquierda + 12} ${geometria.altoPlano - 7}Z`}
        fill={colors.surface} stroke={colors.border} strokeWidth={1} strokeLinejoin="round" />
    </Svg>
  );
}
