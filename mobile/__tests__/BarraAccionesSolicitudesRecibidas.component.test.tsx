// Archivo: mobile/__tests__/BarraAccionesSolicitudesRecibidas.component.test.tsx
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { BarraAccionesSolicitudesRecibidas } from '../src/modules/reservas/presentation/components/BarraAccionesSolicitudesRecibidas';

describe('BarraAccionesSolicitudesRecibidas', () => {
  it('mantiene visibles las acciones y delega la decisión elegida', () => {
    const onDecidir = jest.fn();
    const { getByText, getByLabelText } = render(
      <BarraAccionesSolicitudesRecibidas
        visible
        cantidad={2}
        procesando={false}
        onDecidir={onDecidir}
      />,
    );

    expect(getByText('2 solicitudes seleccionadas')).toBeTruthy();
    fireEvent.press(getByLabelText('Rechazar 2 solicitudes seleccionadas'));
    expect(onDecidir).toHaveBeenCalledWith('rechazar');

    fireEvent.press(getByLabelText('Aceptar 2 solicitudes seleccionadas'));
    expect(onDecidir).toHaveBeenLastCalledWith('aceptar');
  });

  it('no se muestra cuando no hay selecciones activas', () => {
    const { queryByText } = render(
      <BarraAccionesSolicitudesRecibidas
        visible={false}
        cantidad={0}
        procesando={false}
        onDecidir={jest.fn()}
      />,
    );

    expect(queryByText('Elegí cómo responder las solicitudes que seleccionaste.')).toBeNull();
  });

  it('bloquea las dos decisiones mientras hay una operación en curso', () => {
    const onDecidir = jest.fn();
    const { getByLabelText } = render(
      <BarraAccionesSolicitudesRecibidas
        visible
        cantidad={3}
        procesando
        onDecidir={onDecidir}
      />,
    );

    fireEvent.press(getByLabelText('Rechazar 3 solicitudes seleccionadas'));
    fireEvent.press(getByLabelText('Aceptar 3 solicitudes seleccionadas'));
    expect(onDecidir).not.toHaveBeenCalled();
  });
});
