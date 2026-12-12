// Archivo: mobile/__tests__/presentacionConversacionChat.test.ts
import {
  etiquetaMensajesNoLeidos,
  normalizarCantidadNoLeidos,
  textoInsigniaMensajesNoLeidos,
  vistaPreviaConversacion,
} from '../src/presentation/components/chat/presentacionConversacionChat';

describe('presentacionConversacionChat', () => {
  it('normaliza cantidades inválidas, negativas y decimales', () => {
    expect(normalizarCantidadNoLeidos(Number.NaN)).toBe(0);
    expect(normalizarCantidadNoLeidos(Number.POSITIVE_INFINITY)).toBe(0);
    expect(normalizarCantidadNoLeidos(-4)).toBe(0);
    expect(normalizarCantidadNoLeidos(3.8)).toBe(3);
  });

  it('mantiene la insignia compacta para conversaciones con muchos mensajes', () => {
    expect(textoInsigniaMensajesNoLeidos(0)).toBe('');
    expect(textoInsigniaMensajesNoLeidos(7)).toBe('7');
    expect(textoInsigniaMensajesNoLeidos(99)).toBe('99');
    expect(textoInsigniaMensajesNoLeidos(100)).toBe('99+');
    expect(textoInsigniaMensajesNoLeidos(1240)).toBe('99+');
  });

  it('describe el total real para accesibilidad', () => {
    expect(etiquetaMensajesNoLeidos(1)).toBe('1 mensaje sin leer. ');
    expect(etiquetaMensajesNoLeidos(124)).toBe('124 mensajes sin leer. ');
  });

  it('identifica los mensajes propios en la vista previa', () => {
    expect(vistaPreviaConversacion('Hola', 'usuario-1', 'usuario-1')).toBe('Vos: Hola');
    expect(vistaPreviaConversacion('Hola', 'usuario-2', 'usuario-1')).toBe('Hola');
    expect(vistaPreviaConversacion('', 'usuario-1', 'usuario-1')).toBe('');
  });
});
