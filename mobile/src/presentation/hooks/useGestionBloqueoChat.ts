// Archivo: mobile/src/presentation/hooks/useGestionBloqueoChat.ts
import { useCallback, type Dispatch, type SetStateAction } from 'react';

export interface EstadoBloqueoChat {
  bloqueado_por_mi: boolean;
  bloqueado_por_otro: boolean;
  bloqueo_activo: boolean;
}

export interface EstadoBloqueoGuardadoChat {
  usuarioId: string;
  estado: EstadoBloqueoChat;
}

interface AccionDialogoBloqueo {
  text: string;
  style?: 'cancel' | 'destructive';
  onPress?: () => void;
}

interface OpcionesGestionBloqueoChat {
  otroUsuarioId?: string | null;
  nombreActual: string;
  estadoBloqueo: EstadoBloqueoChat | null;
  setEstadoBloqueoGuardado: Dispatch<SetStateAction<EstadoBloqueoGuardadoChat | null>>;
  bloquearUsuario: (usuarioId: string) => Promise<unknown>;
  desbloquearUsuario: (usuarioId: string) => Promise<unknown>;
  guardarEstadoBloqueo: (estado: EstadoBloqueoChat) => void;
  alertar: (titulo: string, mensaje: string, acciones?: AccionDialogoBloqueo[]) => void;
}

/** Reglas de bloqueo/desbloqueo del contacto y restricciones de adjuntos. */
export function useGestionBloqueoChat({
  otroUsuarioId,
  nombreActual,
  estadoBloqueo,
  setEstadoBloqueoGuardado,
  bloquearUsuario,
  desbloquearUsuario,
  guardarEstadoBloqueo,
  alertar,
}: OpcionesGestionBloqueoChat) {
  const gestionarBloqueo = useCallback(() => {
    if (!otroUsuarioId) {
      alertar('No se pudo cargar el usuario', 'Volvé a abrir la conversación e intentá de nuevo.');
      return;
    }

    if (estadoBloqueo?.bloqueado_por_mi) {
      alertar(
        'Desbloquear usuario',
        `¿Querés desbloquear a ${nombreActual || 'esta persona'}?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Desbloquear',
            onPress: () => {
              void desbloquearUsuario(otroUsuarioId)
                .then(() => {
                  setEstadoBloqueoGuardado(previo => {
                    const bloqueadoPorOtro = previo?.usuarioId === otroUsuarioId
                      && previo.estado.bloqueado_por_otro;
                    return {
                      usuarioId: otroUsuarioId,
                      estado: {
                        bloqueado_por_mi: false,
                        bloqueado_por_otro: Boolean(bloqueadoPorOtro),
                        bloqueo_activo: Boolean(bloqueadoPorOtro),
                      },
                    };
                  });
                  alertar('Usuario desbloqueado', 'Se actualizó el bloqueo de esta conversación.');
                })
                .catch(error => alertar(
                  'No se pudo desbloquear',
                  error instanceof Error ? error.message : 'Intentá de nuevo.',
                ));
            },
          },
        ],
      );
      return;
    }

    if (estadoBloqueo?.bloqueado_por_otro) {
      alertar(
        'Adjuntos deshabilitados',
        `${nombreActual || 'Esta persona'} te bloqueó. No podés enviar fotos ni archivos en esta conversación.`,
        [
          { text: 'Entendido' },
          {
            text: 'Bloquear también',
            style: 'destructive',
            onPress: () => {
              void bloquearUsuario(otroUsuarioId)
                .then(() => guardarEstadoBloqueo({
                  bloqueado_por_mi: true,
                  bloqueado_por_otro: true,
                  bloqueo_activo: true,
                }))
                .catch(error => alertar(
                  'No se pudo bloquear',
                  error instanceof Error ? error.message : 'Intentá de nuevo.',
                ));
            },
          },
        ],
      );
      return;
    }

    alertar(
      `Bloquear a ${nombreActual || 'esta persona'}`,
      'No vas a poder enviar fotos, archivos ni ubicaciones en este chat. Podés desbloquear cuando quieras.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Bloquear',
          style: 'destructive',
          onPress: () => {
            void bloquearUsuario(otroUsuarioId)
              .then(() => {
                guardarEstadoBloqueo({
                  bloqueado_por_mi: true,
                  bloqueado_por_otro: Boolean(estadoBloqueo?.bloqueado_por_otro),
                  bloqueo_activo: true,
                });
                alertar('Usuario bloqueado', 'El envío de adjuntos quedó deshabilitado en esta conversación.');
              })
              .catch(error => alertar(
                'No se pudo bloquear',
                error instanceof Error ? error.message : 'Intentá de nuevo.',
              ));
          },
        },
      ],
    );
  }, [
    alertar, bloquearUsuario, desbloquearUsuario, estadoBloqueo,
    guardarEstadoBloqueo, nombreActual,
    otroUsuarioId, setEstadoBloqueoGuardado,
  ]);

  return { gestionarBloqueo };
}
