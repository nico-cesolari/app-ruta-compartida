// Archivo: mobile/src/presentation/hooks/__tests__/useCompartirViajePublicado.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { Share } from 'react-native';
import { useCompartirViajePublicado } from '../useCompartirViajePublicado';

describe('useCompartirViajePublicado', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('agrega el nombre del evento al mensaje de enlace cuando corresponde', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const { result } = renderHook(() => useCompartirViajePublicado(jest.fn()));

    await act(async () => {
      await result.current.compartirEnlace(
        'https://example.com/v/FB8X5O29?ref=wa',
        'Festival de la Música',
      );
    });

    expect(compartir).toHaveBeenCalledWith({
      title: 'Viajes en Ruta Compartida',
      message: [
        'Mirá este viaje en Ruta Compartida.',
        '🎟️ Evento: Festival de la Música',
        'https://example.com/v/FB8X5O29?ref=wa',
      ].join('\n'),
    });
  });

  it('comparte el texto y el enlace en un único campo de mensaje', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.sharedAction,
      activityType: undefined,
    });
    const mostrarError = jest.fn();
    const { result } = renderHook(() => useCompartirViajePublicado(mostrarError));

    await act(async () => {
      await result.current.compartirEnlace('https://example.com/v/FB8X5O29?ref=wa');
    });

    expect(compartir).toHaveBeenCalledTimes(1);
    expect(compartir).toHaveBeenCalledWith({
      title: 'Viajes en Ruta Compartida',
      message: 'Mirá este viaje en Ruta Compartida. https://example.com/v/FB8X5O29?ref=wa',
    });
    expect(mostrarError).not.toHaveBeenCalled();
  });
});
