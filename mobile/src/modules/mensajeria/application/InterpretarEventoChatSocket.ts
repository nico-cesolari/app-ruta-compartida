// Archivo: mobile/src/modules/mensajeria/application/InterpretarEventoChatSocket.ts
/**
 * Interpreta eventos recibidos por el canal WebSocket sin filtrar datos no tipados
 * hacia el resto del módulo.
 */
export interface EventoChatSocket {
  type: string;
  message_id?: string;
  message_ids?: string[];
  active?: boolean;
  user_id?: string;
  contenido?: string;
  editado_en?: string;
}

export function interpretarEventoChatSocket(payload: string): EventoChatSocket | null {
  let dato: unknown;
  try {
    dato = JSON.parse(payload);
  } catch {
    return null;
  }
  if (typeof dato !== 'object' || dato === null || !('type' in dato)
    || typeof (dato as { type?: unknown }).type !== 'string') return null;

  const evento = dato as Record<string, unknown>;
  return {
    type: evento.type as string,
    ...(typeof evento.message_id === 'string' ? { message_id: evento.message_id } : {}),
    ...(Array.isArray(evento.message_ids) && evento.message_ids.every(id => typeof id === 'string')
      ? { message_ids: evento.message_ids as string[] }
      : {}),
    ...(typeof evento.active === 'boolean' ? { active: evento.active } : {}),
    ...(typeof evento.user_id === 'string' ? { user_id: evento.user_id } : {}),
    ...(typeof evento.contenido === 'string' ? { contenido: evento.contenido } : {}),
    ...(typeof evento.editado_en === 'string' ? { editado_en: evento.editado_en } : {}),
  };
}
