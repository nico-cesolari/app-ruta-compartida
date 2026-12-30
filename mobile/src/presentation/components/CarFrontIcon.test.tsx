// Archivo: mobile/src/presentation/components/CarFrontIcon.test.tsx
import React from 'react';
import { render } from '@testing-library/react-native';
import { CarFrontIcon, CAR_FRONT_ICON_GEOMETRY } from './CarFrontIcon';

describe('CarFrontIcon', () => {
  it('mantiene la proporción original y permite personalizar el trazo y el relleno', () => {
    const { getByTestId } = render(
      <CarFrontIcon
        testID="car-front"
        size={32}
        color="#A65A24"
        fillColor="#A65A24"
        detailColor="#F7EBE1"
        strokeWidth={2}
      />,
    );

    const svg = getByTestId('car-front');
    expect(svg.props.viewBox).toBe('0 0 120 96');
    expect(svg.props.width).toBe(32);
    expect(svg.props.height).toBe(32);
    expect(svg.props.stroke).toBe('#A65A24');
    expect(svg.props.strokeWidth).toBe(2);
    expect(getByTestId('car-front-superficie-2').props.fill).toBe('#A65A24');
    expect(getByTestId('car-front-detalle-0').props.stroke).toBe('#F7EBE1');
    expect(getByTestId('car-front-rueda-0').props.fill).toBe('#A65A24');
  });

  it('comparte una sola geometría para el icono nativo y la capa de gestos', () => {
    expect(CAR_FRONT_ICON_GEOMETRY.width).toBe(120);
    expect(CAR_FRONT_ICON_GEOMETRY.height).toBe(96);
    expect(CAR_FRONT_ICON_GEOMETRY.surfaces).toHaveLength(4);
    expect(CAR_FRONT_ICON_GEOMETRY.details).toHaveLength(6);
    expect(CAR_FRONT_ICON_GEOMETRY.wheels).toHaveLength(2);
  });

  it('usa contorno sin rellenar por defecto', () => {
    const { getByTestId } = render(<CarFrontIcon testID="car-front-default" />);
    expect(getByTestId('car-front-default').props.width).toBe(48);
    expect(getByTestId('car-front-default-superficie-2').props.fill).toBe('none');
  });
});
