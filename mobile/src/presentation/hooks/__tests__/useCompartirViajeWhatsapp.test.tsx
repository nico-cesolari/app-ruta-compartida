// Archivo: mobile/src/presentation/hooks/__tests__/useCompartirViajeWhatsapp.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { Linking, Share } from 'react-native';
import { useCompartirViajeWhatsapp } from '../useCompartirViajeWhatsapp';

const viaje = {
  id: 'viaje-123',
  rol: 'pasajero' as const,
  origen: 'Leones',
  destino: 'Córdoba',
  fechaSalida: '2026-12-12T07:30:00-03:00',
  lugaresDisponibles: 3,
  precioPorLugar: 5000,
  monedaCodigo: 'ARS',
  monedaDecimales: 0,
};

const mensajeEsperado = (url: string, titulo = 'Mirá este viaje') => [
  `*${titulo}*`,
  '🚗 *Leones → Córdoba*',
  '📅 Sáb 12/12 · 07:30',
  '💺 3 lugares · $5.000 c/u',
  'Conocé los detalles y reservá en Ruta Compartida:',
  url,
].join('\n');

describe('useCompartirViajeWhatsapp', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('entrega el mensaje completo al selector nativo como un único texto', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.sharedAction,
      activityType: undefined,
    });
    const abrir = jest.spyOn(Linking, 'openURL');
    const crearEnlace = jest.fn().mockResolvedValue({ codigo: 'FB8X5O29' });
    const mostrarError = jest.fn();
    const { result } = renderHook(() => useCompartirViajeWhatsapp({
      dominio: 'example.com',
      crearEnlace,
      mostrarError,
    }));

    await act(async () => {
      await result.current.compartirViaje(viaje);
    });

    expect(crearEnlace).toHaveBeenCalledWith('viaje-123');
    expect(compartir).toHaveBeenCalledWith({
      title: 'Viaje en Ruta Compartida',
      message: mensajeEsperado('https://example.com/v/FB8X5O29?ref=wa'),
    });
    expect(abrir).not.toHaveBeenCalled();
    expect(mostrarError).not.toHaveBeenCalled();
  });

  it('incluye el nombre del evento cuando el viaje pertenece a uno', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.sharedAction,
      activityType: undefined,
    });
    const crearEnlace = jest.fn().mockResolvedValue({ codigo: 'FB8X5O29' });
    const { result } = renderHook(() => useCompartirViajeWhatsapp({
      dominio: 'example.com', crearEnlace, mostrarError: jest.fn(),
    }));

    await act(async () => {
      await result.current.compartirViaje({ ...viaje, eventoNombre: 'Festival de la Música' });
    });

    expect(compartir).toHaveBeenCalledWith({
      title: 'Viaje en Ruta Compartida',
      message: [
        '*Mirá este viaje*',
        '🚗 *Leones → Córdoba*',
        '📅 Sáb 12/12 · 07:30',
        '🎟️ Evento: Festival de la Música',
        '💺 3 lugares · $5.000 c/u',
        'Conocé los detalles y reservá en Ruta Compartida:',
        'https://example.com/v/FB8X5O29?ref=wa',
      ].join('\n'),
    });
  });

  it('comparte con título VIAJO cuando el emisor es conductor', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.sharedAction,
      activityType: undefined,
    });
    const crearEnlace = jest.fn().mockResolvedValue({ codigo: 'FB8X5O29' });
    const { result } = renderHook(() => useCompartirViajeWhatsapp({
      dominio: 'example.com',
      crearEnlace,
      mostrarError: jest.fn(),
    }));

    await act(async () => {
      await result.current.compartirViaje({ ...viaje, rol: 'conductor' });
    });

    expect(compartir).toHaveBeenCalledWith({
      title: 'Viaje en Ruta Compartida',
      message: mensajeEsperado('https://example.com/v/FB8X5O29?ref=wa', 'VIAJO'),
    });
  });

  it('conserva el texto completo si debe recurrir al esquema nativo de WhatsApp', async () => {
    jest.spyOn(Share, 'share').mockRejectedValue(new Error('Selector nativo no disponible'));
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const crearEnlace = jest.fn().mockResolvedValue({ codigo: 'FB8X5O29' });
    const { result } = renderHook(() => useCompartirViajeWhatsapp({
      dominio: 'example.com',
      crearEnlace,
      mostrarError: jest.fn(),
    }));

    await act(async () => {
      await result.current.compartirViaje(viaje);
    });

    expect(abrir).toHaveBeenCalledTimes(1);
    expect(abrir.mock.calls[0][0]).toContain('whatsapp://send?text=');
    expect(new URL(abrir.mock.calls[0][0]).searchParams.get('text')).toBe(
      mensajeEsperado('https://example.com/v/FB8X5O29?ref=wa'),
    );
  });

  it('usa el enlace universal como último respaldo sin perder el formato', async () => {
    jest.spyOn(Share, 'share').mockRejectedValue(new Error('Selector nativo no disponible'));
    const abrir = jest.spyOn(Linking, 'openURL').mockImplementation(async (url: string) => {
      if (url.startsWith('whatsapp://')) throw new Error('Esquema no disponible');
      return undefined;
    });
    const crearEnlace = jest.fn().mockResolvedValue({ codigo: 'FB8X5O29' });
    const { result } = renderHook(() => useCompartirViajeWhatsapp({
      dominio: 'example.com',
      crearEnlace,
      mostrarError: jest.fn(),
    }));

    await act(async () => {
      await result.current.compartirViaje(viaje);
    });

    expect(abrir).toHaveBeenCalledTimes(2);
    const url = abrir.mock.calls[1][0];
    expect(url).toContain('https://wa.me/?text=');
    expect(new URL(url).searchParams.get('text')).toBe(
      mensajeEsperado('https://example.com/v/FB8X5O29?ref=wa'),
    );
  });
});
