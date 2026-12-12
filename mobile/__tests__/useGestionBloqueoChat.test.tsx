// Archivo: mobile/__tests__/useGestionBloqueoChat.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { useGestionBloqueoChat, type EstadoBloqueoChat } from '../src/presentation/hooks/useGestionBloqueoChat';

function preparar(estadoBloqueo: EstadoBloqueoChat | null) {
  const alertar = jest.fn();
  const bloquearUsuario = jest.fn().mockResolvedValue(undefined);
  const desbloquearUsuario = jest.fn().mockResolvedValue(undefined);
  const hook = renderHook(() => {
    const [estadoGuardado, setEstadoGuardado] = useState<{ usuarioId: string; estado: EstadoBloqueoChat } | null>({
      usuarioId: 'usuario-2',
      estado: estadoBloqueo ?? {
        bloqueado_por_mi: false, bloqueado_por_otro: false, bloqueo_activo: false,
      },
    });
    const guardarEstadoBloqueo = (estado: EstadoBloqueoChat) => {
      setEstadoGuardado({ usuarioId: 'usuario-2', estado });
    };
    return {
      ...useGestionBloqueoChat({
        otroUsuarioId: 'usuario-2',
        nombreActual: 'Ana',
        estadoBloqueo,
        setEstadoBloqueoGuardado: setEstadoGuardado,
        bloquearUsuario,
        desbloquearUsuario,
        guardarEstadoBloqueo,
        alertar,
      }),
      estadoGuardado,
    };
  });
  return { ...hook, alertar, bloquearUsuario, desbloquearUsuario };
}

describe('useGestionBloqueoChat', () => {
  it('solicita confirmación y bloquea al contacto', async () => {
    const { result, alertar, bloquearUsuario } = preparar(null);

    act(() => result.current.gestionarBloqueo());
    const acciones = alertar.mock.calls[0][2];

    act(() => acciones[1].onPress?.());
    await waitFor(() => expect(bloquearUsuario).toHaveBeenCalledWith('usuario-2'));
    await waitFor(() => expect(alertar).toHaveBeenLastCalledWith(
      'Usuario bloqueado',
      'El envío de adjuntos quedó deshabilitado en esta conversación.',
    ));
  });

  it('desbloquea y conserva un bloqueo inverso', async () => {
    const { result, alertar, desbloquearUsuario } = preparar({
      bloqueado_por_mi: true,
      bloqueado_por_otro: true,
      bloqueo_activo: true,
    });

    act(() => result.current.gestionarBloqueo());
    const acciones = alertar.mock.calls[0][2];
    act(() => acciones[1].onPress?.());
    await waitFor(() => expect(desbloquearUsuario).toHaveBeenCalledWith('usuario-2'));
    await waitFor(() => expect(result.current.estadoGuardado?.estado).toEqual({
      bloqueado_por_mi: false,
      bloqueado_por_otro: true,
      bloqueo_activo: true,
    }));
  });

  it('avisa si el contacto no está disponible', () => {
    const alertar = jest.fn();
    const { result } = renderHook(() => useGestionBloqueoChat({
      otroUsuarioId: null,
      nombreActual: '',
      estadoBloqueo: null,
      setEstadoBloqueoGuardado: jest.fn(),
      bloquearUsuario: jest.fn(),
      desbloquearUsuario: jest.fn(),
      guardarEstadoBloqueo: jest.fn(),
      alertar,
    }));

    act(() => result.current.gestionarBloqueo());
    expect(alertar).toHaveBeenCalledWith(
      'No se pudo cargar el usuario',
      'Volvé a abrir la conversación e intentá de nuevo.',
    );
  });
});
