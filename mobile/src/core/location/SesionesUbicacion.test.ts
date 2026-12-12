// Archivo: mobile/src/core/location/SesionesUbicacion.test.ts
import {
  normalizarSeguimientoViaje,
  normalizarSesionesUbicacion,
} from './SesionesUbicacion';

describe('estado persistido de ubicación', () => {
  const ahora = Date.parse('2026-12-05T12:00:00.000Z');

  it('ignora endpoints heredados y conserva solo sesiones vigentes', () => {
    expect(normalizarSesionesUbicacion([
      {
        sessionId: 'sesion-valida',
        conversationId: 'viaje-1',
        expiresAt: '2026-12-05T13:00:00.000Z',
        apiBaseUrl: 'http://servidor-controlado-por-tercero.invalid',
      },
      {
        sessionId: 'sesion-vencida',
        conversationId: 'viaje-2',
        expiresAt: '2026-12-05T11:59:59.000Z',
        apiBaseUrl: 'https://api-vieja.example',
      },
      {
        sessionId: 'sesion-fecha-invalida',
        conversationId: 'viaje-3',
        expiresAt: 'no-es-una-fecha',
      },
      { sessionId: 'sin-conversacion', expiresAt: '2026-12-06T00:00:00.000Z' },
    ], ahora)).toEqual([{
      sessionId: 'sesion-valida',
      conversationId: 'viaje-1',
      expiresAt: '2026-12-05T13:00:00.000Z',
    }]);
  });

  it('rechaza datos que no son una lista y elimina duplicados por sesión', () => {
    expect(normalizarSesionesUbicacion(null, ahora)).toEqual([]);
    expect(normalizarSesionesUbicacion([
      { sessionId: 's1', conversationId: 'v1', expiresAt: '2026-12-06T00:00:00.000Z' },
      { sessionId: 's1', conversationId: 'v2', expiresAt: '2026-12-07T00:00:00.000Z' },
    ], ahora)).toEqual([{
      sessionId: 's1',
      conversationId: 'v2',
      expiresAt: '2026-12-07T00:00:00.000Z',
    }]);
  });

  it('normaliza seguimiento de viaje y descarta el endpoint persistido', () => {
    expect(normalizarSeguimientoViaje({
      viajeId: ' viaje-123 ',
      apiBaseUrl: 'http://host-malicioso.invalid',
    })).toEqual({ viajeId: 'viaje-123' });
    expect(normalizarSeguimientoViaje({ viajeId: '  ' })).toBeNull();
    expect(normalizarSeguimientoViaje(undefined)).toBeNull();
  });
});
