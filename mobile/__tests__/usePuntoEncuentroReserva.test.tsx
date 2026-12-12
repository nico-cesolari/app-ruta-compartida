// Archivo: mobile/__tests__/usePuntoEncuentroReserva.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import type { SolicitudDto } from '../src/data/datasources/ViajesApi';
import { usePuntoEncuentroReserva } from '../src/modules/reservas';

jest.mock('expo-location', () => ({
  geocodeAsync: jest.fn().mockResolvedValue([
    { latitude: -32.4, longitude: -63.2 },
  ]),
}));

const solicitud = (overrides: Partial<SolicitudDto> = {}) => ({
  id: 'solicitud-1',
  estado: 'aceptada',
  punto_encuentro: 'Terminal',
  aviso_cercania_disponible: true,
  ...overrides,
}) as SolicitudDto;

function crearOpciones(overrides: Partial<Parameters<typeof usePuntoEncuentroReserva>[0]> = {}) {
  return {
    solicitudesEnProcesoRef: { current: new Set<string>() },
    estaMontada: jest.fn(() => true),
    guardarEnServidor: jest.fn().mockImplementation(async (_id: string, punto: string) => ({
      punto_encuentro: punto,
      punto_encuentro_actualizado: '2026-11-01T10:00:00Z',
    })),
    actualizarSolicitudes: jest.fn(),
    mostrarFeedback: jest.fn(),
    mostrarToast: jest.fn(),
    ...overrides,
  };
}

describe('usePuntoEncuentroReserva', () => {
  it('valida y persiste el punto, actualizando la reserva', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => usePuntoEncuentroReserva(opciones));

    act(() => result.current.setPuntosEdicion({ 'solicitud-1': '  Plaza central  ' }));
    await act(async () => result.current.guardarPuntoEncuentro(solicitud()));

    expect(opciones.guardarEnServidor).toHaveBeenCalledWith(
      'solicitud-1', 'Plaza central', { latitud: -32.4, longitud: -63.2 },
    );
    expect(opciones.actualizarSolicitudes).toHaveBeenCalledTimes(1);
    expect(result.current.puntosEdicion['solicitud-1']).toBe('Plaza central');
    expect(opciones.mostrarToast).toHaveBeenCalledWith('Punto de encuentro guardado.');
    expect(opciones.solicitudesEnProcesoRef.current.has('solicitud-1')).toBe(false);
  });

  it('guarda el texto, pero no activa los avisos cuando no se puede geolocalizar', async () => {
    const opciones = crearOpciones({
      geocodificarPunto: jest.fn().mockResolvedValue(null),
      guardarEnServidor: jest.fn().mockImplementation(async (_id: string, punto: string) => ({
        punto_encuentro: punto,
        punto_encuentro_actualizado: '2026-11-01T10:00:00Z',
        aviso_cercania_disponible: false,
      })),
    });
    const { result } = renderHook(() => usePuntoEncuentroReserva(opciones));

    act(() => result.current.setPuntosEdicion({ 'solicitud-1': 'Plaza central' }));
    await act(async () => result.current.guardarPuntoEncuentro(solicitud()));

    expect(opciones.guardarEnServidor).toHaveBeenCalledWith('solicitud-1', 'Plaza central');
    expect(opciones.actualizarSolicitudes).toHaveBeenCalledTimes(1);
    expect(opciones.mostrarFeedback).toHaveBeenCalledWith(
      'Avisos automáticos no disponibles',
      'Guardamos el punto, pero no pudimos ubicarlo en el mapa. Probá con una dirección más precisa para activar los avisos de cercanía y llegada.',
    );
    expect(opciones.mostrarToast).not.toHaveBeenCalled();
  });

  it('permite activar la geolocalización de un punto guardado sin editar su texto', async () => {
    const opciones = crearOpciones({
      geocodificarPunto: jest.fn().mockResolvedValue({ latitud: -32.4, longitud: -63.2 }),
    });
    const { result } = renderHook(() => usePuntoEncuentroReserva(opciones));

    await act(async () => result.current.guardarPuntoEncuentro(
      solicitud({ aviso_cercania_disponible: false }),
    ));

    expect(opciones.guardarEnServidor).toHaveBeenCalledWith(
      'solicitud-1', 'Terminal', { latitud: -32.4, longitud: -63.2 },
    );
  });

  it('rechaza puntos demasiado cortos sin llamar a la API', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => usePuntoEncuentroReserva(opciones));

    act(() => result.current.setPuntosEdicion({ 'solicitud-1': ' ' }));
    await act(async () => result.current.guardarPuntoEncuentro(solicitud()));

    expect(opciones.guardarEnServidor).not.toHaveBeenCalled();
    expect(opciones.mostrarFeedback).toHaveBeenCalledWith(
      'Falta el punto de encuentro',
      'Indicá una referencia concreta, como una terminal o una esquina.',
    );
  });

  it('normaliza espacios internos y no realiza llamadas si el punto no cambió', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => usePuntoEncuentroReserva(opciones));

    act(() => result.current.setPuntosEdicion({ 'solicitud-1': ' Terminal   central ' }));
    await act(async () => result.current.guardarPuntoEncuentro(solicitud({
      punto_encuentro: 'Terminal central',
    })));

    expect(opciones.guardarEnServidor).not.toHaveBeenCalled();
    expect(result.current.puntosEdicion['solicitud-1']).toBe('Terminal central');
  });

  it('rechaza puntos que superan el límite del campo', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => usePuntoEncuentroReserva(opciones));

    act(() => result.current.setPuntosEdicion({ 'solicitud-1': 'x'.repeat(241) }));
    await act(async () => result.current.guardarPuntoEncuentro(solicitud()));

    expect(opciones.guardarEnServidor).not.toHaveBeenCalled();
    expect(opciones.mostrarFeedback).toHaveBeenCalledWith(
      'Punto demasiado largo',
      'El punto de encuentro puede tener hasta 240 caracteres.',
    );
  });

  it('no permite guardar puntos para reservas no aceptadas', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => usePuntoEncuentroReserva(opciones));

    await act(async () => result.current.guardarPuntoEncuentro(solicitud({ estado: 'pendiente' })));

    expect(opciones.guardarEnServidor).not.toHaveBeenCalled();
  });

  it('libera el bloqueo y muestra el error ante un fallo del servidor', async () => {
    const opciones = crearOpciones({
      guardarEnServidor: jest.fn().mockRejectedValue(new Error('Error de red')),
    });
    const { result } = renderHook(() => usePuntoEncuentroReserva(opciones));

    await act(async () => result.current.guardarPuntoEncuentro(solicitud()));

    expect(opciones.mostrarFeedback).toHaveBeenCalledWith('No se pudo guardar el punto', 'Error de red');
    expect(opciones.solicitudesEnProcesoRef.current.has('solicitud-1')).toBe(false);
    expect(result.current.puntoGuardando).toBeNull();
  });
  it('no actualiza la interfaz si la pantalla se desmonta mientras guarda', async () => {
    let liberar: ((valor: { punto_encuentro: string; punto_encuentro_actualizado: string }) => void) | undefined;
    let montada = true;
    const pendiente = new Promise<{ punto_encuentro: string; punto_encuentro_actualizado: string }>(resolve => {
      liberar = resolve;
    });
    const opciones = crearOpciones({
      estaMontada: () => montada,
      guardarEnServidor: jest.fn().mockReturnValue(pendiente),
    });
    const { result, unmount } = renderHook(() => usePuntoEncuentroReserva(opciones));

    let operacion!: Promise<void>;
    act(() => { operacion = result.current.guardarPuntoEncuentro(solicitud()); });
    unmount();
    montada = false;
    await act(async () => {
      liberar?.({ punto_encuentro: 'Terminal nueva', punto_encuentro_actualizado: '2026-11-01T10:00:00Z' });
      await operacion;
    });

    expect(opciones.actualizarSolicitudes).not.toHaveBeenCalled();
    expect(opciones.mostrarToast).not.toHaveBeenCalled();
    expect(opciones.solicitudesEnProcesoRef.current.has('solicitud-1')).toBe(false);
  });

});
