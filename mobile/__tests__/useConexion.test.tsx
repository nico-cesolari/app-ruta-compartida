import NetInfo from '@react-native-community/netinfo';
import { act, renderHook } from '@testing-library/react-native';
import { useConexion } from '../src/presentation/hooks/useConexion';

describe('useConexion', () => {
  const fetchOriginal = global.fetch;

  afterEach(() => {
    global.fetch = fetchOriginal;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('recupera la conexión sola cuando la API vuelve a responder', async () => {
    jest.useFakeTimers();
    let avisar: (estado: { isConnected: boolean }) => void = () => {};
    jest.spyOn(NetInfo, 'addEventListener').mockImplementation(((listener: typeof avisar) => {
      avisar = listener;
      return () => {};
    }) as never);
    const fetchMock = jest.fn().mockResolvedValue({ ok: false });
    global.fetch = fetchMock as never;

    const { result } = await renderHook(() => useConexion());
    await act(async () => { avisar({ isConnected: true }); });
    expect(result.current.conectado).toBe(false);

    fetchMock.mockResolvedValue({ ok: true });
    await act(async () => { await jest.advanceTimersByTimeAsync(15000); });

    expect(result.current.conectado).toBe(true);
    expect(result.current.falloReintento).toBe(false);
  });
});
