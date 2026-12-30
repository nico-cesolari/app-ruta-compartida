/**
 * Archivo: mobile/src/presentation/components/CarFrontIcon.tsx
 * Icono frontal reutilizable. La geometría se comparte con la barra Skia.
 */
import React from 'react';
import Svg, { Path } from 'react-native-svg';
import type { SvgProps } from 'react-native-svg';

export interface CarFrontIconProps
  extends Omit<SvgProps, 'width' | 'height' | 'color' | 'fill' | 'strokeWidth'> {
  size?: number | string;
  color?: string;
  fillColor?: string;
  detailColor?: string;
  strokeWidth?: number;
}

export const CAR_FRONT_ICON_GEOMETRY = {
  width: 120,
  height: 96,
  surfaces: [
    'M24 47c-5 0-9 2.5-9 6.5 0 3.5 3.5 5.5 9 5.5',
    'M96 47c5 0 9 2.5 9 6.5 0 3.5-3.5 5.5-9 5.5',
    'M34 44 41 22.5C42.2 19 45.2 17 49 17h22c3.8 0 6.8 2 8 5.5L86 44Z',
    'M24 48c0-4.5 3.5-7 8-7h56c4.5 0 8 2.5 8 7v24c0 3.5-2.8 6-6.5 6h-59C26.8 78 24 75.5 24 72Z',
  ],
  details: [
    { d: 'M31 54c0-2.5 2.5-4 6-4l10 1.5c2 .3 3 2 2.5 4L48 60c-.5 1.5-2.5 2.5-4.5 2.2l-9-1.7C32.2 60 31 58.2 31 56Z' },
    { d: 'M89 54c0-2.5-2.5-4-6-4l-10 1.5c-2 .3-3 2-2.5 4l1.5 4.5c.5 1.5 2.5 2.5 4.5 2.2l9-1.7c2.3-.5 3.5-2.3 3.5-4.5Z' },
    { d: 'M55 52h10a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3H55a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3Z' },
    { d: 'M55.5 55H64.5', strokeWidthFactor: 0.7 },
    { d: 'M55.5 58.5H64.5', strokeWidthFactor: 0.7 },
    { d: 'M48.5 66.5h23a2.5 2.5 0 0 1 2.5 2.5v.5a2.5 2.5 0 0 1-2.5 2.5h-23a2.5 2.5 0 0 1-2.5-2.5V69a2.5 2.5 0 0 1 2.5-2.5Z' },
  ],
  wheels: [
    'M31 78h15v6.5c0 2-1.5 3.5-3.5 3.5h-7.9c-2 0-3.6-1.5-3.6-3.5Z',
    'M74 78h15v6.5c0 2-1.6 3.5-3.6 3.5h-7.8c-2 0-3.6-1.5-3.6-3.5Z',
  ],
} as const;

export function CarFrontIcon({
  size = 48,
  color = '#14213D',
  fillColor = 'none',
  detailColor = color,
  strokeWidth = 3.2,
  ...props
}: CarFrontIconProps) {
  return (
    <Svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 96"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {CAR_FRONT_ICON_GEOMETRY.surfaces.map((d, index) => (
        <Path
          key={`surface-${index}`}
          testID={props.testID ? `${props.testID}-superficie-${index}` : undefined}
          d={d}
          fill={fillColor}
        />
      ))}
      {CAR_FRONT_ICON_GEOMETRY.details.map((detail, index) => (
        <Path
          key={`detail-${index}`}
          testID={props.testID ? `${props.testID}-detalle-${index}` : undefined}
          d={detail.d}
          fill="none"
          stroke={detailColor}
          strokeWidth={strokeWidth * (detail.strokeWidthFactor ?? 1)}
        />
      ))}
      {CAR_FRONT_ICON_GEOMETRY.wheels.map((d, index) => (
        <Path
          key={`wheel-${index}`}
          testID={props.testID ? `${props.testID}-rueda-${index}` : undefined}
          d={d}
          fill={color}
        />
      ))}
    </Svg>
  );
}
