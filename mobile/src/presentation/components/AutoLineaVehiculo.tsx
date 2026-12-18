// Archivo: mobile/src/presentation/components/AutoLineaVehiculo.tsx
/** Dibuja una miniatura lineal y compacta de un auto visto de perfil. */
import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

interface Props {
  color?: string;
  tamano?: number;
}

export function AutoLineaVehiculo({ color = '#111B3A', tamano = 52 }: Props) {
  return (
    <Svg width={tamano} height={tamano * 0.62} viewBox="0 0 72 44" fill="none">
      <Path
        d="M8 29.5h4.2l4-11.4c.8-2.2 2.8-3.7 5.2-3.7h22.2c2.1 0 4 1 5.2 2.8l7.4 12.3H64a3 3 0 0 1 3 3v2.2H5v-2.2a3 3 0 0 1 3-3Z"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="m19 18.2-3 9h37.3l-5.9-9.5a4.5 4.5 0 0 0-3.8-2.1H21.4a2.6 2.6 0 0 0-2.4 2.6Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M34 15.6v11.6M49.2 28l-1.7-8.5" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <Circle cx={19.5} cy={34} r={5.2} fill="#FDF1E3" stroke={color} strokeWidth={2.2} />
      <Circle cx={54.2} cy={34} r={5.2} fill="#FDF1E3" stroke={color} strokeWidth={2.2} />
    </Svg>
  );
}
