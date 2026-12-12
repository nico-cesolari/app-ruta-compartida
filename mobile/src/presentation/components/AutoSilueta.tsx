// Archivo: mobile/src/presentation/components/AutoSilueta.tsx
/** Renderiza el recurso vectorial reutilizable del vehículo. */
// Asset vectorial reutilizable del auto lateral de Ruta Compartida.
import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

interface AutoSiluetaProps {
  /** Fondo que recorta las ventanillas y el arco de las ruedas. */
  backgroundColor?: string;
  width?: number;
  height?: number;
}

export function CarSilhouette({
  backgroundColor = '#FFF8F3',
  width = 96,
  height = 31,
}: AutoSiluetaProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 96 31" accessibilityLabel="Auto avanzando hacia el destino">
      <Path
        d="M3.5 22.8 7.7 15.1c1-1.8 3-2.8 5.8-3.2l12.9-1.7 10-7.1c1.5-1.1 3.2-1.6 5.4-1.6h17.6c3.4 0 5.8 1.5 8 4.5l5.4 7.2 9.7 1.7c4.8.8 8 3.6 9 7.5l1 4.1H3.5Z"
        fill="#1B2336"
      />
      <Path
        d="M29.1 9.3 37.8 3.7c1.1-.7 2.4-1 4-1h4.9v6.6Zm19.7-6.6h10.6c2.8 0 4.6 1 6.2 3.2l2.5 3.4H48.8Z"
        fill={backgroundColor}
      />
      {/* El fondo recorta los pasos de rueda; las ruedas se dibujan después y no rotan. */}
      <Circle cx={24.2} cy={24.1} r={8.1} fill={backgroundColor} />
      <Circle cx={72.1} cy={24.1} r={8.1} fill={backgroundColor} />
      <Path
        d="M8.4 16.5c22.1-.3 52.9.1 79.2 1.3"
        stroke="#B5541F"
        strokeWidth={1.7}
        strokeLinecap="round"
        fill="none"
      />
      <Circle cx={24.2} cy={24.1} r={6.2} fill="#1B2336" />
      <Circle cx={72.1} cy={24.1} r={6.2} fill="#1B2336" />
      <Circle cx={24.2} cy={24.1} r={2.25} fill={backgroundColor} />
      <Circle cx={72.1} cy={24.1} r={2.25} fill={backgroundColor} />
      <Path d="M89.8 18.8 93.1 20.1l.4 2.7h-3.7Z" fill={backgroundColor} />
    </Svg>
  );
}
/** Nombre histórico conservado para las escenas que ya usan el asset. */
export const AutoSilueta = CarSilhouette;
