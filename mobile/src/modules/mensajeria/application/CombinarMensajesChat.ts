// Archivo: mobile/src/modules/mensajeria/application/CombinarMensajesChat.ts
interface MensajeCombinable {
  id: string;
  conversacion_id: string;
  creado: string;
  client_id?: string | null;
  grupoAdjuntosId?: string;
  estado_envio?: string;
}

interface EntradaCombinarMensajesChat<TMensaje extends MensajeCombinable> {
  conversacionId: string;
  actuales: readonly TMensaje[];
  recibidos: readonly TMensaje[];
  mensajesLocalesOffline: readonly TMensaje[];
}

/**
 * Une la página reciente del servidor con historial paginado y envíos locales.
 * Deduplica por ID y client_id, conserva adjuntos en curso y no modifica las entradas.
 */
export function combinarMensajesChat<TMensaje extends MensajeCombinable>({
  conversacionId,
  actuales,
  recibidos,
  mensajesLocalesOffline,
}: EntradaCombinarMensajesChat<TMensaje>): TMensaje[] {
  const ordenados = [...recibidos].sort((a, b) => b.creado.localeCompare(a.creado));
  const localesAdjuntos = actuales.filter(mensaje =>
    mensaje.conversacion_id === conversacionId
    && mensaje.id.startsWith('local-adjunto-')
    && (mensaje.estado_envio === 'sending' || mensaje.estado_envio === 'failed'),
  );
  const idsServidor = new Set(ordenados.map(mensaje => mensaje.id));
  const clientesServidor = new Set(
    ordenados.map(mensaje => mensaje.client_id).filter((id): id is string => Boolean(id)),
  );
  const historialPrevio = actuales.filter(mensaje =>
    mensaje.conversacion_id === conversacionId
    && !mensaje.id.startsWith('local-adjunto-')
    && !mensaje.id.startsWith('local-text-')
    && !idsServidor.has(mensaje.id)
    && (!mensaje.client_id || !clientesServidor.has(mensaje.client_id)),
  );
  const locales = [...localesAdjuntos, ...mensajesLocalesOffline];
  const idsVisibles = new Set([...historialPrevio, ...ordenados].map(mensaje => mensaje.id));
  const clientesVisibles = new Set(
    [...historialPrevio, ...ordenados]
      .map(mensaje => mensaje.client_id)
      .filter((id): id is string => Boolean(id)),
  );
  const sinDuplicados = locales.filter(mensaje =>
    !idsVisibles.has(mensaje.id)
    && (!mensaje.client_id || !clientesVisibles.has(mensaje.client_id)),
  );

  return [...sinDuplicados, ...historialPrevio, ...ordenados]
    .sort((a, b) => b.creado.localeCompare(a.creado));
}

/** Incorpora una página histórica sin duplicar mensajes optimistas ni client_id. */
export function agregarPaginaAnteriorMensajesChat<TMensaje extends MensajeCombinable>(
  actuales: readonly TMensaje[],
  anteriores: readonly TMensaje[],
): TMensaje[] {
  const ids = new Set(actuales.map(mensaje => mensaje.id));
  const clientes = new Set(
    actuales.map(mensaje => mensaje.client_id).filter((id): id is string => Boolean(id)),
  );
  return [...actuales, ...anteriores.filter(mensaje =>
    !ids.has(mensaje.id) && (!mensaje.client_id || !clientes.has(mensaje.client_id)),
  )].sort((a, b) => b.creado.localeCompare(a.creado));
}
