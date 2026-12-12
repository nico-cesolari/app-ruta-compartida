// Archivo: mobile/src/presentation/components/chat/presentacionRespuestaChat.ts
import type { MensajeChatDto } from '../../hooks/useColaMensajesOffline';

export interface RespuestaActivaChat {
  autor: string;
  contenido: string;
}

export interface MensajeConRespuestaChat extends RespuestaActivaChat {
  mensaje: string;
}

/** Resume el contenido de cualquier tipo de mensaje para citarlo sin adjuntar datos privados. */
export function resumirMensajeParaRespuestaChat(mensaje: MensajeChatDto): RespuestaActivaChat {
  let contenido = mensaje.contenido || '';
  if (mensaje.tipo === 'text') {
    contenido = interpretarRespuestaChat(contenido)?.mensaje ?? contenido;
  } else if (mensaje.tipo === 'image') {
    const cantidad = mensaje.adjuntos?.length ?? mensaje.adjuntosLocales?.length ?? 0;
    contenido = cantidad > 1 ? String(cantidad) + ' fotos' : 'Foto';
  } else if (mensaje.tipo === 'file') {
    contenido = mensaje.adjuntos?.[0]?.fileName
      || mensaje.adjuntosLocales?.[0]?.name
      || 'Archivo adjunto';
  } else if (mensaje.tipo === 'audio') {
    contenido = 'Nota de voz';
  } else if (mensaje.tipo === 'location') {
    contenido = mensaje.location?.address || 'Ubicación compartida';
  } else if (mensaje.tipo === 'live_location') {
    contenido = 'Ubicación en tiempo real';
  }

  return {
    autor: (mensaje.autor_nombre || 'Contacto').trim().slice(0, 80),
    contenido: limitarCita(contenido),
  };
}

function limitarCita(valor: string): string {
  const limpio = valor.replace(/\s+/g, ' ').trim();
  const caracteres = Array.from(limpio);
  if (caracteres.length <= 120) return limpio;
  return caracteres.slice(0, 117).join('').trimEnd() + '…';
}

/** Prefijo acotado que también se tiene en cuenta al respetar el límite del backend. */
export function prefijoRespuestaChat(respuesta: RespuestaActivaChat): string {
  const autor = respuesta.autor.replace(/[\r\n:]/g, ' ').trim().slice(0, 80) || 'Contacto';
  const cita = limitarCita(respuesta.contenido || 'Mensaje');
  return '↪ ' + autor + ': ' + cita;
}

/** Formato de texto compatible con el contrato actual: versiones anteriores lo leen como texto normal. */
export function serializarRespuestaChat(respuesta: RespuestaActivaChat, texto: string): string {
  return prefijoRespuestaChat(respuesta) + '\n\n' + texto.trim();
}

/** Interpreta las citas creadas por Ruta Compartida para mostrarlas como bloque visual. */
export function interpretarRespuestaChat(contenido: string): MensajeConRespuestaChat | null {
  const coincidencia = /^↪ ([^:\n]{1,80}): ([^\n]{1,120})\n\n([\s\S]+)$/.exec(contenido);
  if (!coincidencia) return null;
  return {
    autor: coincidencia[1],
    contenido: coincidencia[2],
    mensaje: coincidencia[3],
  };
}
