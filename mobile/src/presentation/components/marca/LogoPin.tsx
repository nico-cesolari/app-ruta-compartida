// Archivo: mobile/src/presentation/components/marca/LogoPin.tsx
/**
 * Símbolo original de Ruta Compartida: pin naranja con dos puntos conectados.
 * Se conserva su silueta y proporción para reconocer la marca en cualquier tamaño.
 */
import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { COLOR_MARCA } from '../../../core/theme/marca';

interface LogoPinProps {
  tamano?: number;
  color?: string;
  colorPunto?: string;
}

export function LogoPin({
  tamano = 52,
  color = COLOR_MARCA,
  colorPunto = '#FFFFFF',
}: LogoPinProps) {
  return (
    <Svg
      width={tamano}
      height={tamano * 1.207}
      viewBox="0 0 100 121"
      accessible
      accessibilityRole="image"
      accessibilityLabel="Ruta Compartida: dos puntos unidos dentro de un pin"
    >
      <Path
        d="M50 0C77.6 0 100 22.4 100 50c0 13-5 24-14 33L50 121 14 83C5 74 0 63 0 50 0 22.4 22.4 0 50 0Z"
        fill={color}
      />
      <Path
        d="M39.5 57.5L60.5 36.5"
        fill="none"
        stroke={colorPunto}
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <Circle cx="38" cy="62" r="12.2" fill={colorPunto} />
      <Circle cx="62" cy="38" r="12.2" fill={colorPunto} />
    </Svg>
  );
}
