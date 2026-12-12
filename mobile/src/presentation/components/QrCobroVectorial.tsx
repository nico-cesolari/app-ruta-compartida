// Archivo: mobile/src/presentation/components/QrCobroVectorial.tsx
/** Dibuja el código QR de cobro mediante elementos vectoriales. */
import React, { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

interface Props {
  matriz: boolean[][];
  size?: number;
}

/** No vuelve a codificar la URL: todas las celdas salen del mismo objeto qrcode del backend. */
export function QrCobroVectorial({ matriz, size = 280 }: Props) {
  const dimension = matriz.length;
  // El backend usa qrcode.QRCode(border=4): esos cuatro módulos blancos ya vienen en get_matrix().
  const rutaNegra = useMemo(() => {
    if (!dimension || matriz.some(fila => fila.length !== dimension)) return '';
    const comandos: string[] = [];
    matriz.forEach((fila, y) => {
      fila.forEach((negro, x) => {
        if (negro) comandos.push('M' + x + ' ' + y + 'h1v1h-1z');
      });
    });
    return comandos.join('');
  }, [dimension, matriz]);

  if (!dimension || !rutaNegra) return null;

  return (
    <Svg
      width={size}
      height={size}
      viewBox={'0 0 ' + dimension + ' ' + dimension}
      preserveAspectRatio="xMidYMid meet"
      accessible
      accessibilityRole="image"
      accessibilityLabel="Código QR del link de cobro"
    >
      <Rect x={0} y={0} width={dimension} height={dimension} fill="#FFFFFF" />
      <Path d={rutaNegra} fill="#111111" fillRule="nonzero" />
    </Svg>
  );
}
