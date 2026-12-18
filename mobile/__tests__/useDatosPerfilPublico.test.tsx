// Archivo: mobile/__tests__/useDatosPerfilPublico.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { PerfilPublicoDto } from '../src/data/datasources/ViajesApi';
import { useDatosPerfilPublico } from '../src/presentation/hooks/useDatosPerfilPublico';
import type { useServiciosPerfilPublico } from '../src/presentation/hooks/useServiciosPerfilPublico';

type Servicios = ReturnType<typeof useServiciosPerfilPublico>;

function crearPerfil(usuarioId: string): PerfilPublicoDto {
  return {
    usuario_id: usuarioId,
    nombre: `Perfil ${usuarioId}`,
    foto: null,
    ciudad: null,
    bio: null,
    miembro_desde: null,
    es_conductor: false,
    conductor_verificado: false,
    viajes_finalizados: 0,
    valoracion_promedio: null,
    cantidad_calificaciones: 0,
    resenas: [],
    vehiculo: null,
  };
}

function crearServicios(
  overrides: Partial<{
    obtenerPerfil: (usuarioId: string) => Promise<PerfilPublicoDto>;
    obtenerConversaciones: () => Promise<unknown[]>;
    obtenerConversacionesAmigos: () => Promise<unknown[]>;
  }> = {},
): Servicios {
  return {
    obtenerPerfil: jest.fn().mockImplementation(async id => crearPerfil(id)),
    obtenerConversaciones: jest.fn().mockResolvedValue([]),
    obtenerConversacionesAmigos: jest.fn().mockResolvedValue([]),
    bloquearUsuario: jest.fn().mockResolvedValue(undefined),
    registrarTicket: jest.fn().mockResolvedValue({ id: 'ticket-1' }),
    ...overrides,
  } as unknown as Servicios;
}

describe('useDatosPerfilPublico', () => {
  it('carga el perfil y prioriza una conversación de viaje sobre una de amigos', async () => {
    const servicios = crearServicios({
      obtenerConversaciones: jest.fn().mockResolvedValue([{
        id: 'viaje-1',
        conductor_id: 'usuario-actual',
        pasajero_id: 'usuario-perfil',
      }]),
      obtenerConversacionesAmigos: jest.fn().mockResolvedValue([{
        id: 'amigo-1',
        otro_usuario_id: 'usuario-perfil',
      }]),
    });
    const { result } = renderHook(() => useDatosPerfilPublico({
      usuarioId: 'usuario-perfil',
      usuarioActualId: 'usuario-actual',
      servicios,
    }));

    await waitFor(() => expect(result.current.cargando).toBe(false));
    await waitFor(() => expect(result.current.cargandoChat).toBe(false));

    expect(result.current.perfil?.usuario_id).toBe('usuario-perfil');
    expect(result.current.conversacion).toEqual({ id: 'viaje-1', tipo: 'viaje' });
  });

  it('usa la conversación de amigos cuando no hay una conversación de viaje', async () => {
    const servicios = crearServicios({
      obtenerConversacionesAmigos: jest.fn().mockResolvedValue([{
        id: 'amigo-1',
        otro_usuario_id: 'usuario-perfil',
      }]),
    });
    const { result } = renderHook(() => useDatosPerfilPublico({
      usuarioId: 'usuario-perfil',
      usuarioActualId: 'usuario-actual',
      servicios,
    }));

    await waitFor(() => expect(result.current.cargandoChat).toBe(false));

    expect(result.current.conversacion).toEqual({ id: 'amigo-1', tipo: 'amigo' });
  });

  it('no consulta conversaciones cuando se está viendo el propio perfil', async () => {
    const servicios = crearServicios();
    const { result } = renderHook(() => useDatosPerfilPublico({
      usuarioId: 'usuario-actual',
      usuarioActualId: 'usuario-actual',
      servicios,
    }));

    await waitFor(() => expect(result.current.cargando).toBe(false));

    expect(result.current.conversacion).toBeNull();
    expect(result.current.cargandoChat).toBe(false);
    expect(servicios.obtenerConversaciones).not.toHaveBeenCalled();
    expect(servicios.obtenerConversacionesAmigos).not.toHaveBeenCalled();
  });

  it('descarta la respuesta de un perfil anterior si cambia el usuario consultado', async () => {
    let resolverPerfilAnterior: (perfil: PerfilPublicoDto) => void = () => undefined;
    const servicios = crearServicios({
      obtenerPerfil: jest.fn().mockImplementation((id: string) => {
        if (id === 'perfil-anterior') {
          return new Promise<PerfilPublicoDto>(resolve => {
            resolverPerfilAnterior = resolve;
          });
        }
        return Promise.resolve(crearPerfil(id));
      }),
    });
    const { result, rerender } = renderHook(
      ({ usuarioId }: { usuarioId: string }) => useDatosPerfilPublico({
        usuarioId,
        usuarioActualId: 'usuario-actual',
        servicios,
      }),
      { initialProps: { usuarioId: 'perfil-anterior' } },
    );

    await act(async () => {
      await Promise.resolve();
    });
    expect(servicios.obtenerPerfil).toHaveBeenCalledWith('perfil-anterior');

    rerender({ usuarioId: 'perfil-actual' });
    await waitFor(() => expect(result.current.perfil?.usuario_id).toBe('perfil-actual'));

    await act(async () => {
      resolverPerfilAnterior(crearPerfil('perfil-anterior'));
    });

    expect(result.current.perfil?.usuario_id).toBe('perfil-actual');
  });

  it('permite reintentar la carga cuando el servicio devuelve un error', async () => {
    const obtenerPerfil = jest.fn()
      .mockRejectedValueOnce(new Error('Sin conexión'))
      .mockResolvedValueOnce(crearPerfil('perfil-1'));
    const servicios = crearServicios({ obtenerPerfil });
    const { result } = renderHook(() => useDatosPerfilPublico({
      usuarioId: 'perfil-1',
      usuarioActualId: 'usuario-actual',
      servicios,
    }));

    await waitFor(() => expect(result.current.error).toBe('Sin conexión'));

    await act(async () => {
      await result.current.cargarPerfil();
    });

    expect(result.current.perfil?.usuario_id).toBe('perfil-1');
    expect(result.current.error).toBeNull();
  });
});
