// Archivo: mobile/__tests__/useUbicacionAdjuntosChat.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useUbicacionAdjuntosChat } from '../src/presentation/hooks/useUbicacionAdjuntosChat';

function promesaDiferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

function respuestaDireccion(calle: string, ciudad: string): Response {
  return {
    ok: true,
    json: async () => ({
      address: { road: calle, city: ciudad },
      display_name: `${calle}, ${ciudad}`,
    }),
  } as Response;
}

describe('useUbicacionAdjuntosChat', () => {
  const fetchOriginal = global.fetch;

  afterEach(() => {
    global.fetch = fetchOriginal;
    jest.restoreAllMocks();
  });

  it('descarta geocodificaciones anteriores cuando se mueve el marcador', async () => {
    const primera = promesaDiferida<Response>();
    const segunda = promesaDiferida<Response>();
    const fetchMock = jest.fn()
      .mockReturnValueOnce(primera.promesa)
      .mockReturnValueOnce(segunda.promesa);
    global.fetch = fetchMock as unknown as typeof fetch;

    const { result } = renderHook(() => useUbicacionAdjuntosChat({
      habilitarUbicaciones: true,
      permitirUbicacionTiempoReal: true,
      onEnviarUbicacion: jest.fn(),
      onIniciarUbicacionTiempoReal: jest.fn(),
      alertar: jest.fn(),
      cerrarMenu: jest.fn(),
    }));

    act(() => {
      result.current.actualizarPunto({ lat: -32.4, lng: -63.2 });
      result.current.actualizarPunto({ lat: -32.9, lng: -60.7 });
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);

    await act(async () => {
      segunda.resolver(respuestaDireccion('Av. Segunda', 'Rosario'));
      await segunda.promesa;
    });
    await waitFor(() => {
      expect(result.current.direccion).toBe('Av. Segunda, Rosario');
    });

    await act(async () => {
      primera.resolver(respuestaDireccion('Calle Antigua', 'Villa María'));
      await primera.promesa;
      await Promise.resolve();
    });

    expect(result.current.direccion).toBe('Av. Segunda, Rosario');
    expect(result.current.punto).toEqual({ lat: -32.9, lng: -60.7 });
  });

  it('usa coordenadas como respaldo cuando el servicio de direcciones falla', async () => {
    const fetchOriginal = global.fetch;
    global.fetch = jest.fn().mockRejectedValue(new Error('Sin servicio')) as unknown as typeof fetch;

    const { result } = renderHook(() => useUbicacionAdjuntosChat({
      habilitarUbicaciones: true,
      permitirUbicacionTiempoReal: false,
      alertar: jest.fn(),
      cerrarMenu: jest.fn(),
    }));

    act(() => result.current.actualizarPunto({ lat: -32.4, lng: -63.2 }));

    await waitFor(() => {
      expect(result.current.direccion).toBe('-32.40000, -63.20000');
    });
    global.fetch = fetchOriginal;
  });
});
