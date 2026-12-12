// Archivo: mobile/__tests__/useRoles.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useRoles } from '../src/presentation/hooks/useRoles';

const mockObtenerRoles = jest.fn();

jest.mock('../src/presentation/hooks/useServiciosRoles', () => ({
  useServiciosRoles: () => ({ obtenerRoles: mockObtenerRoles }),
}));

function promesaDiferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

describe('useRoles: aislamiento entre sesiones', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('no muestra roles de la cuenta anterior mientras carga la nueva', async () => {
    const respuestaNueva = promesaDiferida<Array<'conductor' | 'pasajero'>>();
    mockObtenerRoles
      .mockResolvedValueOnce(['conductor'])
      .mockReturnValueOnce(respuestaNueva.promesa);

    const { result, rerender } = renderHook(
      ({ usuarioId }: { usuarioId: string | null }) => useRoles(usuarioId),
      { initialProps: { usuarioId: 'usuario-1' } },
    );

    await waitFor(() => {
      expect(result.current.roles).toEqual(['conductor']);
      expect(result.current.cargando).toBe(false);
    });

    rerender({ usuarioId: 'usuario-2' });

    expect(result.current.roles).toEqual([]);
    expect(result.current.cargando).toBe(true);

    await act(async () => {
      respuestaNueva.resolver(['pasajero']);
      await respuestaNueva.promesa;
    });

    await waitFor(() => {
      expect(result.current.roles).toEqual(['pasajero']);
      expect(result.current.cargando).toBe(false);
    });
  });

  it('muestra el error de la cuenta actual y no deja carga infinita', async () => {
    mockObtenerRoles
      .mockResolvedValueOnce(['conductor'])
      .mockRejectedValue(new Error('No hay conexión'));

    const { result, rerender } = renderHook(
      ({ usuarioId }: { usuarioId: string | null }) => useRoles(usuarioId),
      { initialProps: { usuarioId: 'usuario-1' } },
    );

    await waitFor(() => expect(result.current.roles).toEqual(['conductor']));
    rerender({ usuarioId: 'usuario-2' });

    await waitFor(() => {
      expect(result.current.roles).toEqual([]);
      expect(result.current.error).toBe('No hay conexión');
      expect(result.current.cargando).toBe(false);
    }, { timeout: 3000 });
  });

  it('sincroniza un rol recién habilitado sin depender de una nueva lectura del servidor', async () => {
    mockObtenerRoles.mockResolvedValue(['pasajero']);
    const { result } = renderHook(() => useRoles('usuario-1'));

    await waitFor(() => {
      expect(result.current.roles).toEqual(['pasajero']);
      expect(result.current.cargando).toBe(false);
    });

    act(() => result.current.sincronizarRoles(['pasajero', 'conductor']));

    expect(result.current.roles).toEqual(['pasajero', 'conductor']);
    expect(result.current.error).toBeNull();
    expect(result.current.cargando).toBe(false);
    expect(mockObtenerRoles).toHaveBeenCalledTimes(1);
  });

  it('no conserva roles después de cerrar sesión', async () => {
    mockObtenerRoles.mockResolvedValue(['conductor']);
    const { result, rerender } = renderHook(
      ({ usuarioId }: { usuarioId: string | null }) => useRoles(usuarioId),
      { initialProps: { usuarioId: 'usuario-1' } },
    );

    await waitFor(() => expect(result.current.roles).toEqual(['conductor']));

    rerender({ usuarioId: null });

    await waitFor(() => {
      expect(result.current.roles).toEqual([]);
      expect(result.current.cargando).toBe(false);
    });
  });
});
