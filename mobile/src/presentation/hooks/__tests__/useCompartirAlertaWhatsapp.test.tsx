// Archivo: mobile/src/presentation/hooks/__tests__/useCompartirAlertaWhatsapp.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { Linking, Share } from 'react-native';
import { useCompartirAlertaWhatsapp } from '../useCompartirAlertaWhatsapp';

describe('useCompartirAlertaWhatsapp', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('comparte BUSCO VIAJE con el nombre del evento cuando está asociado', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const { result } = renderHook(() => useCompartirAlertaWhatsapp({
      dominio: 'viajes.example.com', mostrarError: jest.fn(),
    }));

    await act(async () => {
      await result.current.compartirAlertaWhatsapp({
        origen: 'Leones',
        destino: 'Córdoba',
        fecha: '12/12/2026, 07:30',
        eventoNombre: 'Festival de la Música',
      });
    });

    expect(compartir).toHaveBeenCalledWith({
      title: 'Busco viaje · Ruta Compartida',
      message: [
        '*BUSCO VIAJE*',
        '🚗 Leones → Córdoba',
        '📅 12/12/2026, 07:30',
        '🎟️ Evento: Festival de la Música',
        '',
        '¿Vas para ese lado? Sumate como conductor y compartí tu recorrido.',
        'Publicá tu viaje en Ruta Compartida 👉 https://viajes.example.com/#acceso-anticipado',
      ].join('\n'),
    });
  });

  it('comparte BUSCO VIAJE e invita a publicar en Ruta Compartida', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.sharedAction,
      activityType: undefined,
    });
    const abrir = jest.spyOn(Linking, 'openURL');
    const mostrarError = jest.fn();
    const { result } = renderHook(() => useCompartirAlertaWhatsapp({
      dominio: 'viajes.example.com',
      mostrarError,
    }));

    await act(async () => {
      await result.current.compartirAlertaWhatsapp({
        origen: 'Leones',
        destino: 'Córdoba',
        fecha: '12/12/2026, 07:30',
      });
    });

    expect(compartir).toHaveBeenCalledWith({
      title: 'Busco viaje · Ruta Compartida',
      message: [
        '*BUSCO VIAJE*',
        '🚗 Leones → Córdoba',
        '📅 12/12/2026, 07:30',
        '',
        '¿Vas para ese lado? Sumate como conductor y compartí tu recorrido.',
        'Publicá tu viaje en Ruta Compartida 👉 https://viajes.example.com/#acceso-anticipado',
      ].join('\n'),
    });
    expect(abrir).not.toHaveBeenCalled();
    expect(mostrarError).not.toHaveBeenCalled();
    expect(result.current.compartiendoWhatsapp).toBe(false);
  });

});
