// Archivo: mobile/__tests__/CombinarMensajesChat.test.ts
import { agregarPaginaAnteriorMensajesChat, combinarMensajesChat } from '../src/modules/mensajeria/application/CombinarMensajesChat';

interface MensajePrueba {
  id: string;
  conversacion_id: string;
  creado: string;
  client_id?: string | null;
  grupoAdjuntosId?: string;
  estado_envio?: string;
  contenido: string;
}

const mensaje = (overrides: Partial<MensajePrueba> & Pick<MensajePrueba, 'id' | 'contenido'>): MensajePrueba => ({
  conversacion_id: 'chat-1',
  creado: '2026-11-01T10:00:00.000Z',
  ...overrides,
});

describe('combinarMensajesChat', () => {
  it('preserva historial paginado y combina la página reciente en orden descendente', () => {
    const antiguos = mensaje({ id: 'antiguo', contenido: 'Anterior', creado: '2026-10-31T10:00:00.000Z' });
    const recientes = [
      mensaje({ id: 'nuevo-1', contenido: 'Uno', creado: '2026-11-01T12:00:00.000Z' }),
      mensaje({ id: 'nuevo-2', contenido: 'Dos', creado: '2026-11-01T11:00:00.000Z' }),
    ];

    expect(combinarMensajesChat({
      conversacionId: 'chat-1',
      actuales: [antiguos],
      recibidos: recientes,
      mensajesLocalesOffline: [],
    }).map(item => item.id)).toEqual(['nuevo-1', 'nuevo-2', 'antiguo']);
  });

  it('conserva adjuntos activos y mensajes offline que todavía no llegaron al servidor', () => {
    const adjunto = mensaje({
      id: 'local-adjunto-1', contenido: 'Foto', estado_envio: 'sending',
      grupoAdjuntosId: 'local-adjunto-1',
    });
    const offline = mensaje({
      id: 'local-text-client-1', contenido: 'Hola', client_id: 'client-1',
      estado_envio: 'failed',
    });
    const resultado = combinarMensajesChat({
      conversacionId: 'chat-1',
      actuales: [adjunto],
      recibidos: [],
      mensajesLocalesOffline: [offline],
    });

    expect(resultado.map(item => item.id)).toEqual(['local-adjunto-1', 'local-text-client-1']);
  });

  it('deduplica por id y client_id sin mutar las entradas', () => {
    const servidor = mensaje({ id: 'server-1', client_id: 'client-1', contenido: 'Hola' });
    const duplicadoId = mensaje({ id: 'server-1', contenido: 'Duplicado' });
    const duplicadoCliente = mensaje({ id: 'local-text-client-1', client_id: 'client-1', contenido: 'Local' });
    const otraConversacion = mensaje({
      id: 'otro-chat', conversacion_id: 'chat-2', contenido: 'Otro',
    });

    const resultado = combinarMensajesChat({
      conversacionId: 'chat-1',
      actuales: [duplicadoId, duplicadoCliente, otraConversacion],
      recibidos: [servidor],
      mensajesLocalesOffline: [],
    });

    expect(resultado.map(item => item.id)).toEqual(['server-1']);
    expect(duplicadoId.id).toBe('server-1');
    expect(otraConversacion.conversacion_id).toBe('chat-2');
  });
});

describe('agregarPaginaAnteriorMensajesChat', () => {
  it('agrega mensajes antiguos, deduplica por id y client_id y conserva el orden', () => {
    const actual = [
      { id: 'nuevo', conversacion_id: 'chat-1', creado: '2026-11-01T12:00:00Z', client_id: 'cliente-1' },
    ];
    const anteriores = [
      { id: 'antiguo', conversacion_id: 'chat-1', creado: '2026-11-01T09:00:00Z' },
      { id: 'duplicado-id', conversacion_id: 'chat-1', creado: '2026-11-01T08:00:00Z' },
      { id: 'local-text-1', conversacion_id: 'chat-1', creado: '2026-11-01T07:00:00Z', client_id: 'cliente-1' },
    ];
    const pagina = agregarPaginaAnteriorMensajesChat(actual, [
      anteriores[0],
      { ...anteriores[1], id: 'nuevo' },
      anteriores[2],
    ]);
    expect(pagina.map(mensaje => mensaje.id)).toEqual(['nuevo', 'antiguo']);
    expect(actual).toHaveLength(1);
  });
});
