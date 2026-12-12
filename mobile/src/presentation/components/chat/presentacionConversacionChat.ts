// Archivo: mobile/src/presentation/components/chat/presentacionConversacionChat.ts
export function vistaPreviaConversacion(
  contenido?: string | null,
  autorId?: string | null,
  usuarioId?: string,
): string {
  if (!contenido) return '';
  return autorId && autorId === usuarioId ? `Vos: ${contenido}` : contenido;
}

export function normalizarCantidadNoLeidos(cantidad: number): number {
  if (!Number.isFinite(cantidad)) return 0;
  return Math.max(0, Math.floor(cantidad));
}

export function textoInsigniaMensajesNoLeidos(cantidad: number): string {
  const total = normalizarCantidadNoLeidos(cantidad);
  if (total <= 0) return '';
  return total > 99 ? '99+' : String(total);
}

export function etiquetaMensajesNoLeidos(cantidad: number): string {
  const total = normalizarCantidadNoLeidos(cantidad);
  if (total <= 0) return '';
  return total === 1
    ? '1 mensaje sin leer. '
    : `${total} mensajes sin leer. `;
}
