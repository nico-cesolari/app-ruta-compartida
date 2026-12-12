// Archivo: mobile/__tests__/InterpretarEventoChatSocket.test.ts
import { interpretarEventoChatSocket } from '../src/modules/mensajeria';

describe('interpretarEventoChatSocket', () => {
  it('interpreta eventos tipados y conserva solo campos con tipo válido', () => {
    expect(interpretarEventoChatSocket(JSON.stringify({
      type: 'message_delivered', message_id: 'msg-1', active: 'yes', user_id: 42,
    }))).toEqual({ type: 'message_delivered', message_id: 'msg-1' });
  });

  it('valida los identificadores de lectura', () => {
    expect(interpretarEventoChatSocket(JSON.stringify({
      type: 'messages_read', message_ids: ['msg-1', 'msg-2'],
    }))).toEqual({ type: 'messages_read', message_ids: ['msg-1', 'msg-2'] });
    expect(interpretarEventoChatSocket(JSON.stringify({
      type: 'messages_read', message_ids: ['msg-1', 42],
    }))).toEqual({ type: 'messages_read' });
  });

  it('ignora JSON inválido y mensajes sin tipo', () => {
    expect(interpretarEventoChatSocket('{')).toBeNull();
    expect(interpretarEventoChatSocket('{"message_id":"msg-1"}')).toBeNull();
    expect(interpretarEventoChatSocket('null')).toBeNull();
  });
});
