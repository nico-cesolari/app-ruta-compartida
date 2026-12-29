// Archivo: mobile/__tests__/ViajeAdmiteSolicitudes.test.ts
import { viajeTieneLugaresDisponiblesParaSolicitudes } from '../src/modules/reservas/presentation/utils/ViajeAdmiteSolicitudes';

describe('viajeTieneLugaresDisponiblesParaSolicitudes', () => {
  it('muestra solicitudes mientras queda al menos un asiento libre', () => {
    expect(viajeTieneLugaresDisponiblesParaSolicitudes({
      asientos_disponibles: 1,
      estado: 'publicado',
    })).toBe(true);
  });

  it('oculta temporalmente las solicitudes cuando ya no quedan lugares', () => {
    expect(viajeTieneLugaresDisponiblesParaSolicitudes({
      asientos_disponibles: 0,
      estado: 'completo',
    })).toBe(false);
    expect(viajeTieneLugaresDisponiblesParaSolicitudes({
      asientos_disponibles: 0,
      estado: 'publicado',
    })).toBe(false);
  });

  it('no muestra estados completos aunque la disponibilidad recibida esté desactualizada', () => {
    expect(viajeTieneLugaresDisponiblesParaSolicitudes({
      asientos_disponibles: 2,
      estado: 'COMPLETO',
    })).toBe(false);
  });

  it('vuelve a mostrar las solicitudes cuando se libera un asiento', () => {
    expect(viajeTieneLugaresDisponiblesParaSolicitudes({
      asientos_disponibles: 1,
      estado: 'publicado',
    })).toBe(true);
  });

  it('oculta datos de viaje inexistentes o incompletos', () => {
    expect(viajeTieneLugaresDisponiblesParaSolicitudes(null)).toBe(false);
    expect(viajeTieneLugaresDisponiblesParaSolicitudes(undefined)).toBe(false);
    expect(viajeTieneLugaresDisponiblesParaSolicitudes({
      asientos_disponibles: Number.NaN,
      estado: 'publicado',
    })).toBe(false);
  });
});
