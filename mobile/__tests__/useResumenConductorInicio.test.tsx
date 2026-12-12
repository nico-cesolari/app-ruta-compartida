// Archivo: mobile/__tests__/useResumenConductorInicio.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ResumenConductor } from '../src/modules/viajes';
import { useResumenConductorInicio } from '../src/presentation/hooks/useResumenConductorInicio';

const resumen = { solicitudesPendientes: 2 } as unknown as ResumenConductor;

describe('useResumenConductorInicio', () => {
  it('carga el resumen cuando el usuario es conductor y la pantalla está activa', async () => {
    const obtenerResumen = jest.fn().mockResolvedValue(resumen);
    const { result } = renderHook(() => useResumenConductorInicio({
      esConductor: true,
      activaPantalla: true,
      obtenerResumen,
    }));

    await waitFor(() => expect(result.current.resumenConductor).toEqual(resumen));
    expect(result.current.cargandoResumenConductor).toBe(false);
    expect(obtenerResumen).toHaveBeenCalledTimes(1);
  });

  it('no consulta para pasajeros ni con la pantalla inactiva', async () => {
    const obtenerResumen = jest.fn().mockResolvedValue(resumen);
    renderHook(() => useResumenConductorInicio({
      esConductor: false,
      activaPantalla: true,
      obtenerResumen,
    }));

    await act(async () => { await Promise.resolve(); });
    expect(obtenerResumen).not.toHaveBeenCalled();
  });

  it('permite reintentar una consulta fallida', async () => {
    const obtenerResumen = jest.fn()
      .mockRejectedValueOnce(new Error('Sin conexión'))
      .mockResolvedValueOnce(resumen);
    const { result } = renderHook(() => useResumenConductorInicio({
      esConductor: true,
      activaPantalla: true,
      obtenerResumen,
    }));

    await waitFor(() => expect(result.current.errorResumenConductor).toBe('Sin conexión'));
    act(() => result.current.reintentarResumen());
    await waitFor(() => expect(result.current.resumenConductor).toEqual(resumen));
    expect(obtenerResumen).toHaveBeenCalledTimes(2);
  });

  it('conserva el último resumen exitoso cuando falla una actualización posterior', async () => {
    const obtenerResumen = jest.fn()
      .mockResolvedValueOnce(resumen)
      .mockRejectedValueOnce(new Error('Sin conexión'));
    const { result } = renderHook(() => useResumenConductorInicio({
      esConductor: true,
      activaPantalla: true,
      obtenerResumen,
    }));

    await waitFor(() => expect(result.current.resumenConductor).toEqual(resumen));

    act(() => result.current.reintentarResumen());

    await waitFor(() => expect(result.current.errorResumenConductor).toBe('Sin conexión'));
    expect(result.current.resumenConductor).toEqual(resumen);
    expect(result.current.cargandoResumenConductor).toBe(false);
    expect(obtenerResumen).toHaveBeenCalledTimes(2);
  });
});
