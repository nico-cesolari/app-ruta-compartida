// Archivo: mobile/__tests__/useDatosSeguimientoViaje.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import type {
  ParadaViajeDto,
  SeguimientoViajeDto,
  ViajeDto,
  ViajesApi,
} from '../src/data/datasources/ViajesApi';
import { useDatosSeguimientoViaje } from '../src/presentation/hooks/useDatosSeguimientoViaje';

function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

const viaje = (id: string) => ({ id, estado: 'publicado' }) as ViajeDto;
const seguimiento = (id: string) => ({
  viaje_id: id,
  activo: true,
  estado_viaje: 'publicado',
}) as SeguimientoViajeDto;
const parada = (id: string) => ({ id, orden: 1 }) as ParadaViajeDto;

describe('useDatosSeguimientoViaje', () => {
  it('carga viaje, ubicación y paradas al montar', async () => {
    const viajesApi = {
      obtenerViaje: jest.fn().mockResolvedValue(viaje('viaje-1')),
      obtenerUbicacionViaje: jest.fn().mockResolvedValue(seguimiento('viaje-1')),
    } as unknown as Pick<ViajesApi, 'obtenerViaje' | 'obtenerUbicacionViaje'>;
    const cargarParadas = jest.fn().mockResolvedValue([parada('parada-1')]);

    const { result } = renderHook(() => {
      const [paradas, setParadas] = useState<ParadaViajeDto[]>([]);
      return {
        ...useDatosSeguimientoViaje({
          viajeId: 'viaje-1',
          viajesApi,
          cargarParadas,
          setParadas,
        }),
        paradas,
      };
    });

    await waitFor(() => expect(result.current.viaje?.id).toBe('viaje-1'));
    expect(result.current.seguimiento?.viaje_id).toBe('viaje-1');
    expect(result.current.paradas).toEqual([parada('parada-1')]);
    expect(result.current.cargando).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('descarta una respuesta anterior cuando termina después de un refresco nuevo', async () => {
    const viajeAnterior = diferida<ViajeDto>();
    const seguimientoAnterior = diferida<SeguimientoViajeDto>();
    const paradasAnteriores = diferida<ParadaViajeDto[]>();
    const viajeNuevo = diferida<ViajeDto>();
    const seguimientoNuevo = diferida<SeguimientoViajeDto>();
    const paradasNuevas = diferida<ParadaViajeDto[]>();

    const viajesApi = {
      obtenerViaje: jest.fn()
        .mockReturnValueOnce(viajeAnterior.promesa)
        .mockReturnValueOnce(viajeNuevo.promesa),
      obtenerUbicacionViaje: jest.fn()
        .mockReturnValueOnce(seguimientoAnterior.promesa)
        .mockReturnValueOnce(seguimientoNuevo.promesa),
    } as unknown as Pick<ViajesApi, 'obtenerViaje' | 'obtenerUbicacionViaje'>;
    const cargarParadas = jest.fn()
      .mockReturnValueOnce(paradasAnteriores.promesa)
      .mockReturnValueOnce(paradasNuevas.promesa);

    const { result } = renderHook(() => {
      const [paradas, setParadas] = useState<ParadaViajeDto[]>([]);
      return {
        ...useDatosSeguimientoViaje({
          viajeId: 'viaje-1',
          viajesApi,
          cargarParadas,
          setParadas,
        }),
        paradas,
      };
    });

    await waitFor(() => expect(viajesApi.obtenerViaje).toHaveBeenCalledTimes(1));
    let refresco!: Promise<void>;
    act(() => { refresco = result.current.cargar(true); });

    await act(async () => {
      viajeNuevo.resolver(viaje('viaje-nuevo'));
      seguimientoNuevo.resolver(seguimiento('viaje-nuevo'));
      paradasNuevas.resolver([parada('parada-nueva')]);
      await refresco;
    });

    expect(result.current.viaje?.id).toBe('viaje-nuevo');
    expect(result.current.seguimiento?.viaje_id).toBe('viaje-nuevo');
    expect(result.current.paradas).toEqual([parada('parada-nueva')]);

    await act(async () => {
      viajeAnterior.resolver(viaje('viaje-antiguo'));
      seguimientoAnterior.resolver(seguimiento('viaje-antiguo'));
      paradasAnteriores.resolver([parada('parada-antigua')]);
      await Promise.all([
        viajeAnterior.promesa,
        seguimientoAnterior.promesa,
        paradasAnteriores.promesa,
      ]);
    });

    expect(result.current.viaje?.id).toBe('viaje-nuevo');
    expect(result.current.seguimiento?.viaje_id).toBe('viaje-nuevo');
    expect(result.current.paradas).toEqual([parada('parada-nueva')]);
  });
});
