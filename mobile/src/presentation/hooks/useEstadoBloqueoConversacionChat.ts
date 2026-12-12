// Archivo: mobile/src/presentation/hooks/useEstadoBloqueoConversacionChat.ts
import { useCallback, useEffect, useState } from 'react';
import type { EstadoBloqueoChat, EstadoBloqueoGuardadoChat } from './useGestionBloqueoChat';

interface Props {
  activaPantalla: boolean;
  otroUsuarioId?: string;
  obtenerEstado: (usuarioId: string) => Promise<EstadoBloqueoChat>;
}

/** Consulta el bloqueo del contacto activo y descarta respuestas de otro chat. */
export function useEstadoBloqueoConversacionChat({
  activaPantalla,
  otroUsuarioId,
  obtenerEstado,
}: Props) {
  const [guardado, setGuardado] = useState<EstadoBloqueoGuardadoChat | null>(null);

  const guardarEstadoBloqueo = useCallback((estado: EstadoBloqueoChat) => {
    if (!otroUsuarioId) return;
    setGuardado({ usuarioId: otroUsuarioId, estado });
  }, [otroUsuarioId]);

  useEffect(() => {
    if (!activaPantalla || !otroUsuarioId) return;
    let vigente = true;

    void obtenerEstado(otroUsuarioId)
      .then(estado => {
        if (vigente) setGuardado({ usuarioId: otroUsuarioId, estado });
      })
      .catch(() => {
        if (vigente) {
          setGuardado(actual => actual?.usuarioId === otroUsuarioId ? null : actual);
        }
      });

    return () => { vigente = false; };
  }, [activaPantalla, obtenerEstado, otroUsuarioId]);

  return {
    estadoBloqueo: guardado && otroUsuarioId && guardado.usuarioId === otroUsuarioId
      ? guardado.estado
      : null,
    setEstadoBloqueoGuardado: setGuardado,
    guardarEstadoBloqueo,
  };
}
