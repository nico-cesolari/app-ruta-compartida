// Archivo: mobile/__tests__/useCargaMensajesChat.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { useCargaMensajesChat } from '../src/presentation/hooks/useCargaMensajesChat';
import type { MensajeChatDto, MensajeTextoPendiente } from '../src/presentation/hooks/useColaMensajesOffline';
import type { TipoConversacionChat } from '../src/modules/mensajeria';

const mensajeServidor = (id: string): MensajeChatDto => ({
  id, conversacion_id: 'chat-1', creado: '2026-11-01T12:00:00Z',
  tipo: 'text', contenido: id,
} as MensajeChatDto);

function preparar(
  obtenerMensajes: (
    id: string,
    tipo: TipoConversacionChat,
    opciones?: { around?: string },
  ) => Promise<MensajeChatDto[]>,
  mensajeObjetivo: string | null = null,
) {
  const montadaRef = { current: true };
  const consultaRef = { current: 0 };
  const generacionRef = { current: 0 };
  const conversacionActivaRef = { current: { id: 'chat-1' as string | null, tipo: 'viaje' as TipoConversacionChat } };
  const colaMensajesOfflineRef = { current: [] as MensajeTextoPendiente[] };
  const mensajeObjetivoPendienteRef = { current: mensajeObjetivo };
  const cursorAnteriorRef = { current: null as string | null };
  const hook = renderHook(() => {
    const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
    const [hayMas, setHayMas] = useState(false);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);
    return {
      ...useCargaMensajesChat({
        montadaRef, consultaRef, generacionRef, conversacionActivaRef,
        colaMensajesOfflineRef, mensajeObjetivoPendienteRef, cursorAnteriorRef, obtenerMensajes, setMensajes,
        setHayMasMensajes: setHayMas, setCargandoMensajes: setCargando, setError,
      }),
      mensajes, hayMas, cargando, error,
    };
  });
  return { ...hook, montadaRef, consultaRef, generacionRef, conversacionActivaRef, colaMensajesOfflineRef, mensajeObjetivoPendienteRef, cursorAnteriorRef };
}

describe('useCargaMensajesChat', () => {
  it('habilita más historial cuando el servidor lo informa aunque la ventana tenga menos de 50 mensajes', async () => {
    const pagina = Object.assign([mensajeServidor('mensaje-objetivo')], {
      hayMasAnteriores: true,
      cursorAnterior: 'v1.cursor-compuesto',
    });
    const { result, cursorAnteriorRef } = preparar(jest.fn().mockResolvedValue(pagina));

    await act(async () => result.current.cargarMensajes('chat-1', 'viaje'));

    expect(result.current.mensajes.map(mensaje => mensaje.id)).toEqual(['mensaje-objetivo']);
    expect(result.current.hayMas).toBe(true);
    expect(cursorAnteriorRef.current).toBe('v1.cursor-compuesto');
  });

  it('solicita contexto del mensaje objetivo una vez y luego vuelve a la página habitual', async () => {
    const obtenerMensajes = jest.fn()
      .mockResolvedValueOnce([mensajeServidor('anterior'), mensajeServidor('mensaje-objetivo')])
      .mockResolvedValueOnce([mensajeServidor('reciente')]);
    const { result, mensajeObjetivoPendienteRef } = preparar(
      obtenerMensajes,
      'mensaje-objetivo',
    );

    await act(async () => result.current.cargarMensajes('chat-1', 'viaje'));

    expect(obtenerMensajes).toHaveBeenNthCalledWith(
      1, 'chat-1', 'viaje', { around: 'mensaje-objetivo' },
    );
    expect(mensajeObjetivoPendienteRef.current).toBeNull();

    await act(async () => result.current.cargarMensajes('chat-1', 'viaje'));

    expect(obtenerMensajes).toHaveBeenNthCalledWith(2, 'chat-1', 'viaje', undefined);
  });

  it('combina mensajes del servidor con la cola offline', async () => {
    const { result, colaMensajesOfflineRef } = preparar(jest.fn().mockResolvedValue([mensajeServidor('server-1')]));
    colaMensajesOfflineRef.current = [{
      idLocal: 'local-text-client-1', conversacionId: 'chat-1', tipo: 'viaje',
      contenido: 'Pendiente', clientId: 'client-1', creado: '2026-11-01T11:00:00Z',
      autorId: 'usuario-1', autorNombre: 'Ana',
    }];

    await act(async () => result.current.cargarMensajes('chat-1', 'viaje'));

    expect(result.current.mensajes.map(mensaje => mensaje.id)).toEqual(['server-1', 'local-text-client-1']);
    expect(result.current.cargando).toBe(false);
    expect(result.current.error).toBe(null);
  });

  it('ignora una respuesta anterior cuando una consulta más nueva termina primero', async () => {
    let liberarPrimera: ((mensajes: MensajeChatDto[]) => void) | undefined;
    const obtener = jest.fn()
      .mockImplementationOnce(() => new Promise(resolve => { liberarPrimera = resolve; }))
      .mockResolvedValueOnce([mensajeServidor('nuevo')]);
    const { result } = preparar(obtener);

    let primera!: Promise<boolean>;
    act(() => { primera = result.current.cargarMensajes('chat-1', 'viaje'); });
    await act(async () => result.current.cargarMensajes('chat-1', 'viaje'));
    await act(async () => { liberarPrimera?.([mensajeServidor('viejo')]); await primera; });

    expect(result.current.mensajes.map(mensaje => mensaje.id)).toEqual(['nuevo']);
  });

  it('no actualiza una conversación que dejó de estar activa', async () => {
    const { result, conversacionActivaRef } = preparar(jest.fn().mockResolvedValue([mensajeServidor('viejo')]));
    conversacionActivaRef.current = { id: 'chat-2', tipo: 'viaje' };

    await act(async () => result.current.cargarMensajes('chat-1', 'viaje'));

    expect(result.current.mensajes).toHaveLength(0);
    expect(result.current.cargando).toBe(true);
  });

  it('registra errores solo para la consulta vigente', async () => {
    const { result } = preparar(jest.fn().mockRejectedValue(new Error('Sin conexión')));

    await act(async () => result.current.cargarMensajes('chat-1', 'viaje'));

    await waitFor(() => expect(result.current.error).toBe('Sin conexión'));
    expect(result.current.cargando).toBe(false);
  });
});
