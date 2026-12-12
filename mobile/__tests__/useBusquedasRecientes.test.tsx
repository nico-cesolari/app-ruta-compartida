// Archivo: mobile/__tests__/useBusquedasRecientes.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { container } from '../src/di/container';
import type { BusquedaReciente } from '../src/modules/viajes';
import { useBusquedasRecientes } from '../src/presentation/hooks/useBusquedasRecientes';

jest.mock('../src/di/container', () => ({
  container: { storage: { get: jest.fn(), set: jest.fn() } },
}));

const localidad = (id: string, nombre: string) => ({
  id, nombre, provincia: 'Córdoba', etiqueta: nombre + ', Córdoba',
});
const busqueda = (fecha: string): BusquedaReciente => ({
  origen: localidad('origen', 'Villa María'),
  destino: localidad('destino', 'Córdoba'),
  fecha,
  desde: '',
  hasta: '',
  fechaManual: false,
  evento: '',
  eventoElegido: null,
  asientosMinimos: '1',
  precioMaximo: '',
});

describe('useBusquedasRecientes', () => {
  const storage = container.storage as unknown as { get: jest.Mock; set: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    storage.get.mockResolvedValue(null);
    storage.set.mockResolvedValue(undefined);
  });

  it('hidrata búsquedas por usuario y las muestra al completar la lectura', async () => {
    const guardada = busqueda('2026-11-03');
    storage.get.mockResolvedValue(JSON.stringify([guardada]));
    const { result } = renderHook(() => useBusquedasRecientes('usuario-1'));

    await waitFor(() => expect(result.current.busquedasRecientesVisibles).toEqual([guardada]));
    expect(storage.get).toHaveBeenCalledWith('busquedas-recientes:usuario-1');
  });

  it('registra sin duplicar criterios idénticos y persiste el máximo de cuatro', async () => {
    const { result } = renderHook(() => useBusquedasRecientes('usuario-1'));
    await waitFor(() => expect(storage.get).toHaveBeenCalled());

    await act(async () => {
      result.current.registrarBusquedaReciente(busqueda('2026-11-01'));
      result.current.registrarBusquedaReciente(busqueda('2026-11-02'));
      result.current.registrarBusquedaReciente(busqueda('2026-11-03'));
      result.current.registrarBusquedaReciente(busqueda('2026-11-04'));
      result.current.registrarBusquedaReciente(busqueda('2026-11-05'));
      result.current.registrarBusquedaReciente(busqueda('2026-11-05'));
    });

    await waitFor(() => expect(result.current.busquedasRecientesVisibles).toHaveLength(4));
    expect(result.current.busquedasRecientesVisibles[0].fecha).toBe('2026-11-05');
    await waitFor(() => expect(storage.set).toHaveBeenLastCalledWith(
      'busquedas-recientes:usuario-1',
      expect.any(String),
    ));
  });

  it('no muestra datos de otra sesión mientras hidrata un usuario distinto', async () => {
    storage.get.mockImplementation(async (key: string) =>
      key.endsWith('usuario-1') ? JSON.stringify([busqueda('2026-11-01')]) : null,
    );
    const { result, rerender } = renderHook(
      ({ usuarioId }: { usuarioId: string }) => useBusquedasRecientes(usuarioId),
      { initialProps: { usuarioId: 'usuario-1' } },
    );

    await waitFor(() => expect(result.current.busquedasRecientesVisibles).toHaveLength(1));
    rerender({ usuarioId: 'usuario-2' });
    expect(result.current.busquedasRecientesVisibles).toEqual([]);
    await waitFor(() => expect(storage.get).toHaveBeenLastCalledWith('busquedas-recientes:usuario-2'));
    await waitFor(() => expect(result.current.busquedasRecientesVisibles).toEqual([]));
  });
});
