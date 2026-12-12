// Archivo: mobile/__tests__/useNavegacionConversacionesChat.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useNavegacionConversacionesChat } from '../src/presentation/hooks/useNavegacionConversacionesChat';
import type { MensajeChatDto } from '../src/presentation/hooks/useColaMensajesOffline';

function crearMensaje(id: string): MensajeChatDto {
  return {
    id,
    conversacion_id: 'viaje-1',
    autor_id: 'usuario-1',
    autor_nombre: 'Ana',
    contenido: id,
    creado: '2026-11-07T12:00:00.000Z',
    leido: 0,
    tipo: 'text',
  };
}

describe('useNavegacionConversacionesChat', () => {
  it('inicia el destino solicitado sin abrir un chat por defecto', () => {
    const { result } = renderHook(() => useNavegacionConversacionesChat({ dentroTab: true }));

    expect(result.current.activa).toBeNull();
    expect(result.current.tipoConversacion).toBe('viaje');
    expect(result.current.tipoLista).toBe('viaje');
  });

  it('respeta una conversación de amigos como destino inicial', () => {
    const { result } = renderHook(() => useNavegacionConversacionesChat({
      dentroTab: true,
      conversacionAmigoInicial: 'amigo-1',
    }));

    expect(result.current.activa).toBe('amigo-1');
    expect(result.current.tipoConversacion).toBe('amigo');
    expect(result.current.tipoLista).toBe('amigo');
  });

  it('limpia mensajes y reinicia paginación al abrir otra conversación', () => {
    const { result } = renderHook(() => useNavegacionConversacionesChat({ dentroTab: false }));

    act(() => {
      result.current.setMensajes([crearMensaje('mensaje-anterior')]);
      result.current.setCargandoMensajes(false);
      result.current.setHayMasMensajes(false);
      result.current.abrirConversacion('amigo-2', 'amigo');
    });

    expect(result.current.activa).toBe('amigo-2');
    expect(result.current.tipoConversacion).toBe('amigo');
    expect(result.current.mensajes).toEqual([]);
    expect(result.current.cargandoMensajes).toBe(true);
    expect(result.current.hayMasMensajes).toBe(true);
  });

  it('vuelve a la lista y descarta el contenido del chat', () => {
    const { result } = renderHook(() => useNavegacionConversacionesChat({
      dentroTab: false,
      conversacionInicial: 'viaje-1',
    }));

    act(() => {
      result.current.setMensajes([crearMensaje('mensaje-1')]);
      result.current.setCargandoMensajes(false);
      result.current.volverALista();
    });

    expect(result.current.activa).toBeNull();
    expect(result.current.mensajes).toEqual([]);
    expect(result.current.cargandoMensajes).toBe(false);
  });

  it('no borra los mensajes si se vuelve a aplicar el mismo destino inicial', () => {
    const { result } = renderHook(() => useNavegacionConversacionesChat({
      dentroTab: false,
      conversacionInicial: 'viaje-1',
    }));

    act(() => {
      result.current.setMensajes([crearMensaje('mensaje-existente')]);
      result.current.setCargandoMensajes(false);
      result.current.aplicarEntradaInicial('viaje-1', 'viaje');
    });

    expect(result.current.mensajes.map(m => m.id)).toEqual(['mensaje-existente']);
    expect(result.current.cargandoMensajes).toBe(false);
  });

  it('reinicia contenido y categoría cuando cambia la conversación inicial', () => {
    const { result } = renderHook(() => useNavegacionConversacionesChat({
      dentroTab: false,
      conversacionInicial: 'viaje-1',
    }));

    act(() => {
      result.current.setMensajes([crearMensaje('mensaje-anterior')]);
      result.current.aplicarEntradaInicial('amigo-1', 'amigo');
    });

    expect(result.current.activa).toBe('amigo-1');
    expect(result.current.tipoConversacion).toBe('amigo');
    expect(result.current.tipoLista).toBe('amigo');
    expect(result.current.mensajes).toEqual([]);
    expect(result.current.cargandoMensajes).toBe(true);
    expect(result.current.hayMasMensajes).toBe(true);
  });

  it('delega la apertura externa cuando el chat vive dentro de una pestaña', () => {
    const onAbrirChatExterno = jest.fn();
    const { result } = renderHook(() => useNavegacionConversacionesChat({
      dentroTab: true,
      onAbrirChatExterno,
    }));

    act(() => result.current.abrirConversacion('viaje-externo', 'viaje'));

    expect(onAbrirChatExterno).toHaveBeenCalledWith('viaje-externo', 'viaje');
    expect(result.current.activa).toBeNull();
  });
});
