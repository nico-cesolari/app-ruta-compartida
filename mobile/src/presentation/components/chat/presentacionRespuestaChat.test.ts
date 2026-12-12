// Archivo: mobile/src/presentation/components/chat/presentacionRespuestaChat.test.ts
import {
  interpretarRespuestaChat,
  resumirMensajeParaRespuestaChat,
  serializarRespuestaChat,
} from './presentacionRespuestaChat';
import type { MensajeChatDto } from '../../hooks/useColaMensajesOffline';

describe('presentacionRespuestaChat', () => {
  it('conserva el texto citado y el mensaje nuevo en un formato interoperable', () => {
    const contenido = serializarRespuestaChat(
      { autor: 'Lucía', contenido: '¿A qué hora salimos?' },
      'A las ocho.',
    );

    expect(contenido).toBe('↪ Lucía: ¿A qué hora salimos?\n\nA las ocho.');
    expect(interpretarRespuestaChat(contenido)).toEqual({
      autor: 'Lucía',
      contenido: '¿A qué hora salimos?',
      mensaje: 'A las ocho.',
    });
  });

  it('limita la cita para no exceder el espacio reservado del mensaje', () => {
    const contenido = serializarRespuestaChat(
      { autor: 'Contacto', contenido: 'x'.repeat(300) },
      'Ok',
    );

    expect(contenido.split('\n\n')[0].length).toBeLessThanOrEqual(140);
    expect(interpretarRespuestaChat(contenido)?.mensaje).toBe('Ok');
  });

  it('mantiene intactas las horas y los dos puntos dentro de la cita', () => {
    const contenido = serializarRespuestaChat(
      { autor: 'Lucía: conductora', contenido: 'Llego a las 8:30, esperame.' },
      'Perfecto.',
    );

    expect(interpretarRespuestaChat(contenido)).toEqual({
      autor: 'Lucía  conductora',
      contenido: 'Llego a las 8:30, esperame.',
      mensaje: 'Perfecto.',
    });
  });

  it('resume una respuesta citada usando solo el texto visible', () => {
    const citado = serializarRespuestaChat(
      { autor: 'Lucía', contenido: '¿A qué hora salimos?' },
      'A las ocho.',
    );
    const resumen = resumirMensajeParaRespuestaChat({
      id: 'mensaje-2',
      conversacion_id: 'chat-1',
      autor_id: 'nico',
      autor_nombre: 'Nico',
      contenido: citado,
      creado: '2026-12-03T20:00:00Z',
      leido: 0,
      tipo: 'text',
    } as MensajeChatDto);

    expect(resumen).toEqual({ autor: 'Nico', contenido: 'A las ocho.' });
  });

  it('no interpreta mensajes normales como respuestas', () => {
    expect(interpretarRespuestaChat('Nos vemos a las ocho.')).toBeNull();
  });

  it('no convierte una cita vacía en un mensaje válido', () => {
    expect(interpretarRespuestaChat('↪ Lucía: hola\n\n')).toBeNull();
  });
});
