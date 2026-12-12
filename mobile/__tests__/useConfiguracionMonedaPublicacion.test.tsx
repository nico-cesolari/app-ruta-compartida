// Archivo: mobile/__tests__/useConfiguracionMonedaPublicacion.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useConfiguracionMonedaPublicacion } from '../src/presentation/hooks/useConfiguracionMonedaPublicacion';

describe('useConfiguracionMonedaPublicacion', () => {
  it('habilita publicación cuando backend y adapter ARS coinciden', async () => {
    const obtenerConfiguracion = jest.fn().mockResolvedValue({
      codigo: 'ARS',
      nombre: 'Peso argentino',
      simbolo: '$',
      decimales: 2,
    });

    const { result } = renderHook(() =>
      useConfiguracionMonedaPublicacion(obtenerConfiguracion),
    );

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
      expect(result.current.configuracion).toEqual({
        codigo: 'ARS',
        nombre: 'Peso argentino',
        simbolo: '$',
        decimales: 2,
        incrementoPrecio: 500,
      });
    });
    expect(result.current.error).toBeNull();
    expect(obtenerConfiguracion).toHaveBeenCalledTimes(1);
  });

  it('bloquea publicación si el backend activa una moneda sin adapter móvil', async () => {
    const obtenerConfiguracion = jest.fn().mockResolvedValue({
      codigo: 'USD',
      nombre: 'Dólar estadounidense',
      simbolo: 'US$',
      decimales: 2,
    });

    const { result } = renderHook(() =>
      useConfiguracionMonedaPublicacion(obtenerConfiguracion),
    );

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
      expect(result.current.error).toMatch(/adapter móvil compatible/i);
    });
    expect(result.current.configuracion).toBeNull();
  });

  it('permite reintentar después de un fallo de red', async () => {
    const obtenerConfiguracion = jest.fn()
      .mockRejectedValueOnce(new Error('sin conexión'))
      .mockResolvedValueOnce({
        codigo: 'ARS',
        nombre: 'Peso argentino',
        simbolo: '$',
        decimales: 2,
      });

    const { result } = renderHook(() =>
      useConfiguracionMonedaPublicacion(obtenerConfiguracion),
    );

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
      expect(result.current.error).toBeTruthy();
    });

    await act(async () => {
      result.current.reintentar();
    });

    await waitFor(() => {
      expect(result.current.configuracion?.codigo).toBe('ARS');
      expect(result.current.error).toBeNull();
    });
    expect(obtenerConfiguracion).toHaveBeenCalledTimes(2);
  });

  it('captura un fallo síncrono del adaptador de consulta', async () => {
    const obtenerConfiguracion = jest.fn(() => {
      throw new Error('fallo inmediato');
    });

    const { result } = renderHook(() =>
      useConfiguracionMonedaPublicacion(obtenerConfiguracion),
    );

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
      expect(result.current.configuracion).toBeNull();
      expect(result.current.error).toBeTruthy();
    });
  });
});
