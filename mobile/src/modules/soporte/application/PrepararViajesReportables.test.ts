// Archivo: mobile/src/modules/soporte/application/PrepararViajesReportables.test.ts
import { prepararViajesReportables } from './PrepararViajesReportables';

describe('prepararViajesReportables', () => {
  it('ordena por fecha, elimina duplicados por rol y limita a veinte', () => {
    const viajes = Array.from({ length: 22 }, (_, indice) => ({
      id: `viaje-${indice}`,
      titulo: `Origen ${indice} → Destino`,
      fecha: `2026-11-${String(indice + 1).padStart(2, '0')}T12:00:00`,
      estado: 'publicado',
      rol: 'Conductor' as const,
    }));
    const resultado = prepararViajesReportables([
      ...viajes,
      viajes[0],
      { ...viajes[0], rol: 'Pasajero', fecha: '2026-11-30T12:00:00' },
    ]);

    expect(resultado).toHaveLength(20);
    expect(resultado[0].id).toBe('viaje-0');
    expect(resultado[0].rol).toBe('Pasajero');
    expect(resultado[1].id).toBe('viaje-21');
    expect(resultado.some(viaje => viaje.id === 'viaje-0' && viaje.rol === 'Pasajero')).toBe(true);
  });
});
