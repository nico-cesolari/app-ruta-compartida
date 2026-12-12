// Archivo: mobile/__tests__/usePaginacionMensajesChat.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useState } from 'react';
import { usePaginacionMensajesChat } from '../src/presentation/hooks/usePaginacionMensajesChat';
import type { MensajeChatDto } from '../src/presentation/hooks/useColaMensajesOffline';
import type { ServiciosChat } from '../src/presentation/hooks/useServiciosChat';

const mensaje = (id: string, creado: string): MensajeChatDto => ({
  id,
  conversacion_id: 'chat-1',
  creado,
  tipo: 'text',
  contenido: id,
} as MensajeChatDto);

describe('usePaginacionMensajesChat', () => {
  it('usa el cursor compuesto del servidor y mantiene el siguiente estado de paginación', async () => {
    const obtenerMensajesAnteriores = jest.fn().mockResolvedValue(
      Object.assign(
        [mensaje('anterior', '2026-12-02T10:00:00Z')],
        {
          hayMasAnteriores: true,
          cursorAnterior: 'v1.cursor-siguiente',
        },
      ),
    );
    const cursorAnteriorRef = { current: 'v1.cursor-inicial' as string | null };
    const montadaRef = { current: true };
    const generacionRef = { current: 1 };
    const consultaRef = { current: 0 };
    const cargandoRef = { current: false };
    const conversacionActivaRef = {
      current: { id: 'chat-1' as string | null, tipo: 'viaje' as const },
    };

    const { result } = renderHook(() => {
      const [mensajes, setMensajes] = useState<MensajeChatDto[]>([
        mensaje('actual', '2026-12-03T10:00:00Z'),
      ]);
      const [hayMasMensajes, setHayMasMensajes] = useState(true);
      const [cargandoAnteriores, setCargandoAnteriores] = useState(false);
      const [error, setError] = useState<string | null>(null);
      const cargarAnteriores = usePaginacionMensajesChat({
        conversacionId: 'chat-1',
        tipoConversacion: 'viaje',
        mensajes,
        hayMasMensajes,
        cargandoAnteriores,
        montadaRef,
        generacionRef,
        consultaRef,
        cargandoRef,
        conversacionActivaRef,
        cursorAnteriorRef,
        obtenerMensajesAnteriores: obtenerMensajesAnteriores as ServiciosChat['obtenerMensajesAnteriores'],
        setMensajes,
        setHayMasMensajes,
        setCargandoAnteriores,
        setError,
      });
      return {
        cargarAnteriores,
        mensajes,
        hayMasMensajes,
        cargandoAnteriores,
        error,
      };
    });

    await act(async () => {
      await result.current.cargarAnteriores();
    });

    expect(obtenerMensajesAnteriores).toHaveBeenCalledWith(
      'chat-1',
      'viaje',
      'v1.cursor-inicial',
      50,
    );
    expect(result.current.mensajes.map(item => item.id)).toEqual(['actual', 'anterior']);
    expect(result.current.hayMasMensajes).toBe(true);
    expect(cursorAnteriorRef.current).toBe('v1.cursor-siguiente');
    expect(result.current.cargandoAnteriores).toBe(false);
    expect(result.current.error).toBeNull();
  });
});
