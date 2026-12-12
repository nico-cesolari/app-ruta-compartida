// Archivo: mobile/src/modules/mensajeria/application/InterpretarEventoChatSocket.test.ts
import { interpretarEventoChatSocket } from './InterpretarEventoChatSocket';

describe('interpretarEventoChatSocket', () => {
  it('expone cambios de texto y marca temporal de edición', () => {
    expect(interpretarEventoChatSocket(JSON.stringify({
      type: 'message_edited',
      message_id: 'mensaje-1',
      contenido: 'Texto corregido',
      editado_en: '2026-12-03T20:00:00Z',
    }))).toEqual({
      type: 'message_edited',
      message_id: 'mensaje-1',
      contenido: 'Texto corregido',
      editado_en: '2026-12-03T20:00:00Z',
    });
  });

  it('reconoce eventos de reacciones sin aceptar campos no tipados', () => {
    expect(interpretarEventoChatSocket(JSON.stringify({
      type: 'message_reactions_updated',
      message_id: 'mensaje-1',
      payload_privado: { secreto: true },
    }))).toEqual({
      type: 'message_reactions_updated',
      message_id: 'mensaje-1',
    });
  });

  it('descarta payloads inválidos', () => {
    expect(interpretarEventoChatSocket('{')).toBeNull();
    expect(interpretarEventoChatSocket(JSON.stringify({ type: 7 }))).toBeNull();
  });
});
