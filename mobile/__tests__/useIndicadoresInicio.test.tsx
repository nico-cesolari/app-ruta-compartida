// Archivo: mobile/__tests__/useIndicadoresInicio.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { Evento } from '../src/modules/eventos';
import { useIndicadoresInicio } from '../src/presentation/hooks/useIndicadoresInicio';

const eventoFuturo: Evento = {
  id: 'evento-1',
  nombre: 'Festival',
  ubicacion: 'Villa María',
  fechaInicio: '2027-06-01T20:00:00-03:00',
  descripcion: 'Música',
};

function crearOpciones(overrides: Partial<Parameters<typeof useIndicadoresInicio>[0]> = {}) {
  return {
    activaPantalla: true,
    mostrarDatosDemo: false,
    obtenerNotificaciones: jest.fn().mockResolvedValue({ no_leidas: 3 }),
    listarEventos: jest.fn().mockResolvedValue([eventoFuturo]),
    ...overrides,
  };
}

describe('useIndicadoresInicio', () => {
  it('carga notificaciones y eventos en paralelo', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useIndicadoresInicio(opciones));

    await waitFor(() => expect(result.current.cargandoEventos).toBe(false));
    expect(result.current.notificacionesNuevas).toBe(3);
    expect(result.current.eventosCercanos).toEqual([eventoFuturo]);
  });

  it('conserva eventos aunque falle la consulta de notificaciones', async () => {
    const opciones = crearOpciones({
      obtenerNotificaciones: jest.fn().mockRejectedValue(new Error('Sin conexión')),
    });
    const { result } = renderHook(() => useIndicadoresInicio(opciones));

    await waitFor(() => expect(result.current.cargandoEventos).toBe(false));
    expect(result.current.notificacionesNuevas).toBe(0);
    expect(result.current.eventosCercanos).toEqual([eventoFuturo]);
  });

  it('no consulta mientras la pantalla está inactiva', async () => {
    const opciones = crearOpciones({ activaPantalla: false });
    const { result } = renderHook(() => useIndicadoresInicio(opciones));

    await act(async () => { await Promise.resolve(); });
    expect(opciones.obtenerNotificaciones).not.toHaveBeenCalled();
    expect(opciones.listarEventos).not.toHaveBeenCalled();
    expect(result.current.cargandoEventos).toBe(true);
  });

  it('oculta eventos demo cuando el modo demo está desactivado', async () => {
    const opciones = crearOpciones({
      listarEventos: jest.fn().mockResolvedValue([
        eventoFuturo,
        { ...eventoFuturo, id: 'demo', esDemo: true },
      ]),
    });
    const { result } = renderHook(() => useIndicadoresInicio(opciones));

    await waitFor(() => expect(result.current.cargandoEventos).toBe(false));
    expect(result.current.eventosCercanos.map(evento => evento.id)).toEqual(['evento-1']);
  });
});
