// Archivo: mobile/__tests__/useUbicacionesVivasChat.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import type { ViajeDto, SesionUbicacionChatDto } from '../src/data/datasources/ViajesApi';
import type { MensajeChatDto } from '../src/presentation/hooks/useColaMensajesOffline';
import type { VisorMapaChat } from '../src/presentation/hooks/TiposUbicacionesVivasChat';
import { useUbicacionesVivasChat } from '../src/presentation/hooks/useUbicacionesVivasChat';

function sesion(overrides: Partial<SesionUbicacionChatDto> = {}): SesionUbicacionChatDto {
  return {
    id: 'sesion-1',
    chatId: 'chat-1',
    senderId: 'usuario-1',
    startedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    lastLat: -32.4,
    lastLng: -63.2,
    lastUpdatedAt: new Date().toISOString(),
    status: 'active',
    ...overrides,
  };
}

function mensajeLive(ubicacion = sesion(), overrides: Partial<MensajeChatDto> = {}): MensajeChatDto {
  return {
    id: 'mensaje-live-1',
    conversacion_id: 'chat-1',
    autor_id: 'usuario-1',
    autor_nombre: 'Ana',
    contenido: 'Ubicación en tiempo real',
    creado: new Date().toISOString(),
    leido: 0,
    tipo: 'live_location',
    liveLocation: ubicacion,
    ...overrides,
  } as MensajeChatDto;
}

function preparar({
  conversacionId = 'chat-1',
  usuarioId = 'usuario-1',
  mensajesIniciales = [mensajeLive()],
  viaje = {
    origen: 'Villa María',
    origen_latitud: -32.4,
    origen_longitud: -63.2,
    fecha_salida: new Date().toISOString(),
  } as ViajeDto,
  visorInicial = null,
  obtenerUbicacionesTiempoReal = jest.fn().mockResolvedValue({ sesiones: [sesion()] }),
}: {
  conversacionId?: string | null;
  usuarioId?: string;
  mensajesIniciales?: MensajeChatDto[];
  viaje?: ViajeDto | null;
  visorInicial?: VisorMapaChat | null;
  obtenerUbicacionesTiempoReal?: jest.Mock;
} = {}) {
  const hook = renderHook(
    ({ id }: { id: string | null }) => {
      const [mensajes, setMensajes] = useState(mensajesIniciales);
      const [visorMapa, setVisorMapa] = useState<VisorMapaChat | null>(visorInicial);
      return {
        ...useUbicacionesVivasChat({
          activaPantalla: true,
          conversacionId: id,
          tipoConversacion: 'viaje',
          usuarioId,
          mensajes,
          viaje,
          puntoEncuentroLive: null,
          visorMapa,
          setMensajes,
          setVisorMapa,
          obtenerUbicacionesTiempoReal,
        }),
        mensajes,
        visorMapa,
      };
    },
    { initialProps: { id: conversacionId } },
  );
  return { ...hook, obtenerUbicacionesTiempoReal };
}

function promesaDiferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

describe('useUbicacionesVivasChat', () => {
  it('deriva el punto de encuentro y permite compartir dentro de la ventana del viaje', () => {
    const { result } = preparar();

    expect(result.current.puntoEncuentroParaMapa).toEqual({
      lat: -32.4,
      lng: -63.2,
      label: 'Villa María',
    });
    expect(result.current.permiteLivePorVentana).toBe(true);
    expect(result.current.idSesionPropia).toBe('sesion-1');
  });

  it('prioriza el punto guardado en el visor y el punto en vivo', () => {
    const visor = {
      lat: -32.5,
      lng: -63.3,
      address: 'Punto del mapa',
      puntoEncuentro: { lat: -32.6, lng: -63.4, label: 'Punto fijado' },
    };
    const { result } = preparar({ visorInicial: visor });

    expect(result.current.puntoEncuentroParaMapa).toEqual(visor.puntoEncuentro);
  });

  it('sincroniza el mapa ampliado con la última posición de su sesión', async () => {
    const ubicacion = sesion({ lastLat: -32.7, lastLng: -63.5 });
    const visor = {
      lat: -32.4,
      lng: -63.2,
      address: 'Ubicación compartida',
      live: true,
      sessionId: ubicacion.id,
    };
    const { result } = preparar({
      mensajesIniciales: [mensajeLive(ubicacion)],
      visorInicial: visor,
    });

    await waitFor(() => {
      expect(result.current.visorMapa).toMatchObject({
        sessionId: ubicacion.id,
        lat: -32.7,
        lng: -63.5,
      });
    });
  });

  it('actualiza solo los campos de una sesión cuando llega el refresco remoto', async () => {
    const actualizado = sesion({
      lastLat: -32.8,
      lastLng: -63.6,
      lastUpdatedAt: '2026-11-01T12:05:00.000Z',
    });
    const obtenerUbicacionesTiempoReal = jest.fn().mockResolvedValue({ sesiones: [actualizado] });
    const { result } = preparar({ obtenerUbicacionesTiempoReal });

    await waitFor(() => {
      expect(result.current.mensajes[0].liveLocation).toMatchObject({
        lastLat: -32.8,
        lastLng: -63.6,
      });
    });
    expect(obtenerUbicacionesTiempoReal).toHaveBeenCalledWith('chat-1', 'viaje');
    expect(result.current.mensajes[0].contenido).toBe('Ubicación en tiempo real');
  });

  it('descarta el refresco pendiente al cambiar de conversación', async () => {
    const pendiente = promesaDiferida<{ sesiones: SesionUbicacionChatDto[] }>();
    const obtenerUbicacionesTiempoReal = jest.fn(() => pendiente.promesa);
    const { result, rerender } = preparar({ obtenerUbicacionesTiempoReal });

    await waitFor(() => expect(obtenerUbicacionesTiempoReal).toHaveBeenCalledTimes(1));
    rerender({ id: 'chat-2' });

    await act(async () => {
      pendiente.resolver({
        sesiones: [sesion({ lastLat: -33.9, lastLng: -64.1 })],
      });
      await pendiente.promesa;
    });

    expect(result.current.mensajes[0].liveLocation?.lastLat).toBe(-32.4);
  });

  it('excluye sesiones de otra persona y sesiones vencidas', () => {
    const vencida = sesion({
      id: 'sesion-vencida',
      status: 'active',
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    });
    const ajena = sesion({ id: 'sesion-ajena', senderId: 'usuario-2' });
    const { result } = preparar({
      mensajesIniciales: [
        mensajeLive(vencida),
        mensajeLive(ajena, { id: 'mensaje-ajeno' }),
      ],
    });

    expect(result.current.idSesionPropia).toBeUndefined();
    expect(result.current.permiteLivePorVentana).toBe(true);
  });
});
