// Archivo: mobile/src/presentation/hooks/useServiciosPerfilPublico.ts
import { useMemo } from 'react';
import { container } from '../../di/container';
import type { NuevoTicketSoporte } from '../../modules/soporte';

/** Adaptadores del perfil público, sus conversaciones y acciones de seguridad. */
export function useServiciosPerfilPublico() {
  return useMemo(() => ({
    obtenerPerfil: (usuarioId: string) => container.viajesApi.obtenerPerfilPublico(usuarioId),
    obtenerConversaciones: () => container.viajesApi.obtenerConversaciones(),
    obtenerConversacionesAmigos: () => container.viajesApi.obtenerConversacionesAmigos(),
    bloquearUsuario: (usuarioId: string) => container.viajesApi.bloquearUsuario(usuarioId),
    registrarTicket: (ticket: NuevoTicketSoporte) => container.registrarTicketSoporte.execute(ticket),
  }), []);
}
