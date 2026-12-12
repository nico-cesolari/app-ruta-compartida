// Archivo: mobile/__tests__/ContenidoUbicacionVivaMensaje.component.test.tsx
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import type { SesionUbicacionChatDto } from '../src/data/datasources/ViajesApi';
import { ContenidoUbicacionVivaMensaje } from '../src/presentation/components/chat/ContenidoUbicacionVivaMensaje';

jest.mock('react-native-maps', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('../src/presentation/components/chat/MarcadorUbicacionAnimado', () => ({
  MarcadorUbicacionAnimado: () => null,
}));

const actualizacion = '2026-11-01T12:00:00.000Z';
const sesion: SesionUbicacionChatDto = {
  id: 'sesion-1',
  chatId: 'chat-1',
  senderId: 'usuario-1',
  startedAt: actualizacion,
  expiresAt: '2026-11-01T13:00:00.000Z',
  lastLat: -32.4,
  lastLng: -63.2,
  lastUpdatedAt: actualizacion,
  status: 'active',
};

describe('ContenidoUbicacionVivaMensaje', () => {
  it('presenta la vigencia y delega apertura del mapa y detención', () => {
    const onVerMapa = jest.fn();
    const onDetener = jest.fn();
    const reloj = Date.parse(actualizacion) + 1000;
    const { getByText, getByLabelText } = render(
      <ContenidoUbicacionVivaMensaje
        ubicacion={sesion}
        nombreAutor="Pasajero"
        propio
        oscuro={false}
        reloj={reloj}
        puntoEncuentro={{ lat: -32.41, lng: -63.21, label: 'Terminal' }}
        onVerMapa={onVerMapa}
        onDetener={onDetener}
      />,
    );

    expect(getByText('Quedan 60 min')).toBeTruthy();
    expect(getByText('Actualizada ahora')).toBeTruthy();

    fireEvent.press(getByLabelText('Ver ubicación en el mapa'));
    expect(onVerMapa).toHaveBeenCalledWith(expect.objectContaining({
      lat: -32.4,
      lng: -63.2,
      live: true,
      sessionId: 'sesion-1',
      puntoEncuentro: { lat: -32.41, lng: -63.21, label: 'Terminal' },
    }));

    fireEvent.press(getByLabelText('Dejar de compartir ubicación en tiempo real'));
    expect(onDetener).toHaveBeenCalledTimes(1);
  });

  it('muestra un estado seguro si la ubicación terminó y las fechas son inválidas', () => {
    const { getByText, queryByText } = render(
      <ContenidoUbicacionVivaMensaje
        ubicacion={{
          ...sesion,
          expiresAt: 'fecha-invalida',
          lastUpdatedAt: 'fecha-invalida',
          lastLat: null,
          lastLng: null,
          status: 'expired',
        }}
        nombreAutor="Conductor"
        propio={false}
        oscuro={false}
        reloj={Date.parse(actualizacion)}
        onVerMapa={jest.fn()}
        onDetener={jest.fn()}
      />,
    );

    expect(getByText('Finalizó')).toBeTruthy();
    expect(queryByText(/Última actualización/)).toBeNull();
    expect(queryByText(/NaN/)).toBeNull();
  });
});
