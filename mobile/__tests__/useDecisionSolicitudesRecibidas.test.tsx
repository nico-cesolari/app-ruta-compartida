// Archivo: mobile/__tests__/useDecisionSolicitudesRecibidas.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useDecisionSolicitudesRecibidas } from '../src/modules/reservas';

type Solicitud = { id: string; estado: string };

const solicitudes: Solicitud[] = [
  { id: 'pendiente-1', estado: 'pendiente' },
  { id: 'aceptada-1', estado: 'aceptada' },
  { id: 'pendiente-2', estado: 'pendiente' },
];

function crearOpciones(overrides: Partial<Parameters<typeof useDecisionSolicitudesRecibidas<Solicitud>>[0]> = {}) {
  return {
    solicitudes,
    seleccionadas: ['pendiente-1', 'aceptada-1', 'pendiente-2'],
    decidirSolicitudes: jest.fn().mockResolvedValue({
      resultados: [{ ok: true }, { ok: true }],
    }),
    estaMontada: jest.fn(() => true),
    cargar: jest.fn().mockResolvedValue(undefined),
    mostrarFeedback: jest.fn(),
    mostrarToast: jest.fn(),
    ...overrides,
  };
}

describe('useDecisionSolicitudesRecibidas', () => {
  it('procesa únicamente solicitudes pendientes y actualiza el listado', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useDecisionSolicitudesRecibidas(opciones));

    await act(async () => {
      await result.current.decidir('aceptar');
    });

    expect(opciones.decidirSolicitudes).toHaveBeenCalledWith(['pendiente-1', 'pendiente-2'], 'aceptar');
    expect(opciones.cargar).toHaveBeenCalledTimes(1);
    expect(opciones.mostrarToast).toHaveBeenCalledWith('2 solicitud(es) aceptadas correctamente.');
    expect(result.current.procesando).toBe(false);
    expect(result.current.solicitudesEnProcesoRef.current.size).toBe(0);
  });

  it('informa los resultados parciales sin ocultar los fallos', async () => {
    const opciones = crearOpciones({
      decidirSolicitudes: jest.fn().mockResolvedValue({
        resultados: [{ ok: true }, { ok: false }],
      }),
    });
    const { result } = renderHook(() => useDecisionSolicitudesRecibidas(opciones));

    await act(async () => {
      await result.current.decidir('rechazar');
    });

    expect(opciones.mostrarFeedback).toHaveBeenCalledWith(
      'Solicitudes procesadas',
      expect.stringContaining('1 no se pudieron procesar'),
    );
    expect(opciones.mostrarToast).not.toHaveBeenCalled();
  });

  it('correlaciona resultados por ID y no cuenta dos veces una solicitud', async () => {
    const opciones = crearOpciones({
      decidirSolicitudes: jest.fn().mockResolvedValue({
        resultados: [
          { solicitud_id: 'pendiente-2', ok: true },
          { solicitud_id: 'pendiente-2', ok: true },
          { solicitud_id: 'desconocida', ok: true },
        ],
      }),
    });
    const { result } = renderHook(() => useDecisionSolicitudesRecibidas(opciones));

    await act(async () => result.current.decidir('aceptar'));

    expect(opciones.mostrarFeedback).toHaveBeenCalledWith(
      'Solicitudes procesadas',
      expect.stringContaining('1 no se pudieron procesar'),
    );
    expect(opciones.mostrarToast).not.toHaveBeenCalled();
  });

  it('libera los bloqueos aunque falle la operación', async () => {
    const opciones = crearOpciones({
      decidirSolicitudes: jest.fn().mockRejectedValue(new Error('Sin conexión')),
    });
    const { result } = renderHook(() => useDecisionSolicitudesRecibidas(opciones));

    await act(async () => {
      await result.current.decidir('aceptar');
    });

    expect(opciones.mostrarFeedback).toHaveBeenCalledWith('No se pudo completar la acción', 'Sin conexión');
    expect(result.current.solicitudesEnProcesoRef.current.size).toBe(0);
    expect(result.current.procesando).toBe(false);
  });

  it('no envía solicitudes cuando la selección no contiene pendientes', async () => {
    const opciones = crearOpciones({ seleccionadas: ['aceptada-1'] });
    const { result } = renderHook(() => useDecisionSolicitudesRecibidas(opciones));

    await act(async () => {
      await result.current.decidir('aceptar');
    });

    expect(opciones.decidirSolicitudes).not.toHaveBeenCalled();
    expect(opciones.cargar).not.toHaveBeenCalled();
  });
});
