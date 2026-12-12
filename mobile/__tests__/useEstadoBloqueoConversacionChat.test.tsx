// Archivo: mobile/__tests__/useEstadoBloqueoConversacionChat.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { EstadoBloqueoChat } from '../src/presentation/hooks/useGestionBloqueoChat';
import { useEstadoBloqueoConversacionChat } from '../src/presentation/hooks/useEstadoBloqueoConversacionChat';

function promesaDiferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

const desbloqueado: EstadoBloqueoChat = {
  bloqueado_por_mi: false,
  bloqueado_por_otro: false,
  bloqueo_activo: false,
};

const bloqueado: EstadoBloqueoChat = {
  bloqueado_por_mi: true,
  bloqueado_por_otro: false,
  bloqueo_activo: true,
};

describe('useEstadoBloqueoConversacionChat', () => {
  it('descarta la respuesta de una conversación anterior', async () => {
    const primera = promesaDiferida<EstadoBloqueoChat>();
    const obtenerEstado = jest.fn((usuarioId: string) => (
      usuarioId === 'usuario-1' ? primera.promesa : Promise.resolve(bloqueado)
    ));

    const { result, rerender } = renderHook(
      ({ otroUsuarioId }: { otroUsuarioId: string }) => useEstadoBloqueoConversacionChat({
        activaPantalla: true,
        otroUsuarioId,
        obtenerEstado,
      }),
      { initialProps: { otroUsuarioId: 'usuario-1' } },
    );

    rerender({ otroUsuarioId: 'usuario-2' });
    await waitFor(() => expect(result.current.estadoBloqueo).toEqual(bloqueado));

    await act(async () => {
      primera.resolver(desbloqueado);
      await primera.promesa;
    });

    expect(result.current.estadoBloqueo).toEqual(bloqueado);
    expect(obtenerEstado).toHaveBeenCalledTimes(2);
  });

  it('guarda el estado solo para el contacto actual', () => {
    const { result, rerender } = renderHook(
      ({ otroUsuarioId }: { otroUsuarioId: string }) => useEstadoBloqueoConversacionChat({
        activaPantalla: false,
        otroUsuarioId,
        obtenerEstado: jest.fn().mockResolvedValue(desbloqueado),
      }),
      { initialProps: { otroUsuarioId: 'usuario-1' } },
    );

    act(() => result.current.guardarEstadoBloqueo(bloqueado));
    expect(result.current.estadoBloqueo).toEqual(bloqueado);

    rerender({ otroUsuarioId: 'usuario-2' });
    expect(result.current.estadoBloqueo).toBeNull();
  });

  it('devuelve null cuando todavía no hay una conversación seleccionada', () => {
    const obtenerEstado = jest.fn().mockResolvedValue(desbloqueado);

    const { result } = renderHook(() => useEstadoBloqueoConversacionChat({
      activaPantalla: true,
      otroUsuarioId: undefined,
      obtenerEstado,
    }));

    expect(result.current.estadoBloqueo).toBeNull();
    expect(obtenerEstado).not.toHaveBeenCalled();
  });

  it('no inicia consultas con la pantalla oculta', () => {
    const obtenerEstado = jest.fn().mockResolvedValue(desbloqueado);

    renderHook(() => useEstadoBloqueoConversacionChat({
      activaPantalla: false,
      otroUsuarioId: 'usuario-1',
      obtenerEstado,
    }));

    expect(obtenerEstado).not.toHaveBeenCalled();
  });
});
