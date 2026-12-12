// Archivo: mobile/__tests__/useReservasDatos.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useReservasDatos } from '../src/modules/reservas';
import type { ServiciosCargaReservas } from '../src/modules/reservas';

interface Viaje {
  id: string;
  origen: string;
  destino: string;
}
interface Solicitud {
  id: string;
  viaje_id: string;
}
interface Detalle {
  id: string;
}
type SolicitudRecibida = Solicitud & { viajeResumen: string };
type Servicios = ServiciosCargaReservas<string, Viaje, Solicitud, Detalle>;

const servicios: Servicios = {
  obtenerRoles: jest.fn().mockResolvedValue([]),
  esConductor: () => false,
  esPasajero: () => false,
  obtenerMisViajes: jest.fn().mockResolvedValue([]),
  obtenerMisSolicitudes: jest.fn().mockResolvedValue([]),
  obtenerDetalleViaje: jest.fn(),
  obtenerSolicitudes: jest.fn(),
  resumenViaje: () => '',
};

describe('useReservasDatos', () => {
  it('publica de forma reactiva cuándo terminó la primera carga', async () => {
    const { result } = renderHook(() => useReservasDatos(servicios));

    expect(result.current.datosInicialesCargados).toBe(false);

    await act(async () => {
      await result.current.consultar();
    });

    expect(result.current.datosInicialesCargados).toBe(true);
  });

  it('descarta entidades nulas al actualizar solicitudes propias y recibidas', () => {
    const { result } = renderHook(() => useReservasDatos(servicios));

    act(() => {
      result.current.setMisSolicitudes([
        null as unknown as Solicitud,
        { id: 'propia-1', viaje_id: 'viaje-1' },
      ]);
      result.current.setSolicitudesRecibidas([
        undefined as unknown as SolicitudRecibida,
        { id: 'recibida-1', viaje_id: 'viaje-2', viajeResumen: 'Córdoba → Rosario' },
      ]);
    });

    expect(result.current.misSolicitudes).toEqual([
      { id: 'propia-1', viaje_id: 'viaje-1' },
    ]);
    expect(result.current.solicitudesRecibidas).toEqual([
      { id: 'recibida-1', viaje_id: 'viaje-2', viajeResumen: 'Córdoba → Rosario' },
    ]);
  });

  it('también sanitiza el resultado de una actualización funcional', () => {
    const { result } = renderHook(() => useReservasDatos(servicios));

    act(() => {
      result.current.setSolicitudesRecibidas(actuales => [
        ...actuales,
        null as unknown as SolicitudRecibida,
      ]);
    });

    expect(result.current.solicitudesRecibidas).toEqual([]);
  });
});
