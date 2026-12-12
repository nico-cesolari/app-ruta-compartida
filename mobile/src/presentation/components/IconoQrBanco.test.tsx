// Archivo: mobile/src/presentation/components/IconoQrBanco.test.tsx
import React from 'react';
import { Image, PixelRatio, StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { IconoQrBanco } from './IconoQrBanco';

describe('IconoQrBanco', () => {
  it('mantiene el recurso QR original de Flaticon centrado como patrón central', () => {
    const { getByLabelText, getByTestId, UNSAFE_getByType } = render(
      <IconoQrBanco />,
    );

    expect(getByLabelText('Código QR')).toBeTruthy();
    expect(UNSAFE_getByType(Image).props.source).toEqual({
      uri: 'https://cdn-icons-png.flaticon.com/512/1341/1341632.png',
    });
    const zona = PixelRatio.roundToNearestPixel(32 * 0.72);
    const inicio = PixelRatio.roundToNearestPixel((32 - zona) / 2);
    expect(StyleSheet.flatten(getByTestId('qr-zona-centrada').props.style)).toMatchObject({
      width: zona,
      height: zona,
      left: inicio,
      top: inicio,
    });
  });

  it('conserva las esquinas originales sin duplicarlas y mantiene tamaño y color configurables', () => {
    const { getByLabelText, getByTestId, queryByTestId, UNSAFE_getByType } = render(
      <IconoQrBanco size={42} color="#A64B00" />,
    );

    expect(StyleSheet.flatten(getByLabelText('Código QR').props.style)).toMatchObject({
      width: 42,
      height: 42,
    });

    const imagen = UNSAFE_getByType(Image);
    const zona = PixelRatio.roundToNearestPixel(42 * 0.72);
    const inicio = PixelRatio.roundToNearestPixel((42 - zona) / 2);
    const margen = PixelRatio.roundToNearestPixel(42 * 0.04);
    const ladoImagen = zona + margen * 2;
    expect(imagen.props.style).toMatchObject({
      width: ladoImagen,
      height: ladoImagen,
      left: -margen,
      top: -margen,
      tintColor: '#A64B00',
    });
    expect(StyleSheet.flatten(getByTestId('qr-zona-centrada').props.style)).toMatchObject({
      width: zona,
      height: zona,
      left: inicio,
      top: inicio,
    });

    // Recorte, escala y desplazamiento quedan alineados a píxeles físicos.
    for (const medida of [zona, inicio, margen, ladoImagen]) {
      expect(medida * PixelRatio.get()).toBeCloseTo(
        Math.round(medida * PixelRatio.get()),
        5,
      );
    }

    // El contorno está formado solo por las cuatro esquinas, sin un rectángulo añadido.
    expect(queryByTestId('qr-borde-patron')).toBeNull();

    // Las esquinas cercanas pertenecen al PNG original; no se dibujan otras por fuera.
    expect(queryByTestId('qr-marco-separado')).toBeNull();
  });
});
