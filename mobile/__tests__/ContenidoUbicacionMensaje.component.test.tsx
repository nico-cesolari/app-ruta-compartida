// Archivo: mobile/__tests__/ContenidoUbicacionMensaje.component.test.tsx
import React from 'react';
import { Linking, Share } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { ContenidoUbicacionMensaje } from '../src/presentation/components/chat/ContenidoUbicacionMensaje';

jest.mock('react-native-maps', () => ({
  __esModule: true,
  default: () => null,
  Marker: () => null,
  PROVIDER_GOOGLE: 'google',
}));

describe('ContenidoUbicacionMensaje', () => {
  it('delegates the full map view and supports directions and sharing', async () => {
    const onVerMapa = jest.fn();
    const abrirUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const ubicacion = { lat: -32.4, lng: -63.2, address: 'Terminal de ómnibus' };
    const { getByLabelText } = render(
      <ContenidoUbicacionMensaje
        ubicacion={ubicacion}
        propio={false}
        hora="Ahora"
        onVerMapa={onVerMapa}
      />,
    );

    fireEvent.press(getByLabelText('Ver ubicación en mapa completo'));
    expect(onVerMapa).toHaveBeenCalledTimes(1);

    fireEvent.press(getByLabelText('Cómo llegar a la ubicación compartida'));
    expect(abrirUrl).toHaveBeenCalledWith('https://www.google.com/maps/dir/?api=1&destination=-32.4,-63.2');

    fireEvent.press(getByLabelText('Compartir ubicación'));
    expect(compartir).toHaveBeenCalledWith({
      title: 'Ubicación compartida',
      message: 'https://www.google.com/maps/search/?api=1&query=-32.4,-63.2',
      url: 'https://www.google.com/maps/search/?api=1&query=-32.4,-63.2',
    });

    abrirUrl.mockRestore();
    compartir.mockRestore();
  });
});
