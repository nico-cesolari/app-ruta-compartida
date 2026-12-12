// Archivo: mobile/__tests__/useReporteAdjuntoChat.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useReporteAdjuntoChat } from '../src/presentation/hooks/useReporteAdjuntoChat';
import type { MensajeChatDto } from '../src/presentation/hooks/useColaMensajesOffline';

describe('useReporteAdjuntoChat', () => {
  it('solicita confirmación y reporta una imagen', async () => {
    const alertar = jest.fn();
    const reportarAdjunto = jest.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useReporteAdjuntoChat({
      conversacionId: 'chat-1',
      tipoConversacion: 'viaje',
      reportarAdjunto,
      alertar,
    }));
    const mensaje = { id: 'mensaje-1', tipo: 'image' } as MensajeChatDto;

    act(() => result.current.solicitarReporteAdjunto(mensaje));
    const acciones = alertar.mock.calls[0][2];
    act(() => acciones[1].onPress?.());

    await waitFor(() => expect(reportarAdjunto).toHaveBeenCalledWith(
      'chat-1', 'mensaje-1', 'viaje', 'Contenido inapropiado',
    ));
    await waitFor(() => expect(alertar).toHaveBeenLastCalledWith(
      'Reporte enviado',
      'Gracias. Registramos el reporte del adjunto.',
    ));
  });

  it('ignora mensajes no reportables y chats no activos', () => {
    const alertar = jest.fn();
    const reportarAdjunto = jest.fn();
    let conversacionId: string | null = null;
    const { result, rerender } = renderHook(() => useReporteAdjuntoChat({
      conversacionId,
      tipoConversacion: 'viaje',
      reportarAdjunto,
      alertar,
    }));

    act(() => result.current.solicitarReporteAdjunto({ id: 'm1', tipo: 'text' } as MensajeChatDto));
    expect(alertar).not.toHaveBeenCalled();
    expect(reportarAdjunto).not.toHaveBeenCalled();
    conversacionId = 'chat-1';
    rerender({});
    act(() => result.current.solicitarReporteAdjunto({ id: 'm2', tipo: 'audio' } as MensajeChatDto));
    expect(alertar).not.toHaveBeenCalled();
  });
});
