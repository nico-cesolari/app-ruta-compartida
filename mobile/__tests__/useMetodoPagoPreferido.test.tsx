// Archivo: mobile/__tests__/useMetodoPagoPreferido.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMetodoPagoPreferido } from '../src/presentation/hooks/useMetodoPagoPreferido';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

describe('useMetodoPagoPreferido', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
  });

  it('hidrata una preferencia válida del almacenamiento', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('transferencia');
    const { result } = renderHook(() => useMetodoPagoPreferido());

    await waitFor(() => expect(result.current.metodoPagoPreferido).toBe('transferencia'));
  });

  it('persiste inmediatamente una nueva elección', () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    const { result } = renderHook(() => useMetodoPagoPreferido());

    act(() => result.current.setMetodoPagoPreferido('mercadopago'));

    expect(result.current.metodoPagoPreferido).toBe('mercadopago');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@ruta-compartida/metodo-pago-preferido',
      'mercadopago',
    );
  });

  it('no pisa una elección local con una lectura inicial tardía', async () => {
    let resolver: ((valor: string | null) => void) | undefined;
    (AsyncStorage.getItem as jest.Mock).mockReturnValue(new Promise(resolve => { resolver = resolve; }));
    const { result } = renderHook(() => useMetodoPagoPreferido());

    act(() => result.current.setMetodoPagoPreferido('transferencia'));
    await act(async () => { resolver?.('efectivo'); await Promise.resolve(); });

    expect(result.current.metodoPagoPreferido).toBe('transferencia');
  });
});
