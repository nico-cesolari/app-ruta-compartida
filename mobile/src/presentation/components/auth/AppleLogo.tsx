// Archivo: mobile/src/presentation/components/auth/AppleLogo.tsx
/** Renderiza el logotipo de Apple para el acceso. */
import React from 'react';
import Svg, { Path } from 'react-native-svg';

interface AppleLogoProps {
  /** Ancho y alto en píxeles. */
  size?: number;
  /** Color de la silueta, según la variante clara u oscura del botón. */
  color?: string;
}

/** Renderiza el logo de Apple en silueta monocromática. */
export function AppleLogo({ size = 22, color = '#FFFFFF' }: AppleLogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 384 512">
      <Path
        fill={color}
        d="M318.7 268.7c-.2-36.7 16.9-64.4 51.5-84.8-19.4-27.7-48.7-43-87.7-46-37-2.9-77.5 21.6-92.3 21.6-15.6 0-51.5-20.6-79.5-20.6C52.9 139.4 0 179.3 0 260.9c0 24.1 4.4 49 13.2 74.7 11.7 33.9 53.9 117 97.9 115.7 25.6-.6 43.7-18.2 78.1-18.2 33.4 0 50.1 18.2 78.7 18.2 44.4-.6 82.5-74.1 93.7-108.1-59.7-28.2-42.9-72.8-42.9-74.5zM263.5 105.4c28.5-33.9 25.9-64.9 25.1-76-25.2 1.5-54.3 17.2-70.9 36.6-18.3 20.9-29.1 46.7-26.8 75.7 27.3 2.1 52.3-11.9 72.6-36.3z"
      />
    </Svg>
  );
}
