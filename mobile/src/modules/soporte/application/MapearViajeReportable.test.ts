// Archivo: mobile/src/modules/soporte/application/MapearViajeReportable.test.ts
import { filaDesdeSolicitud, filaDesdeViaje } from './MapearViajeReportable';

describe('MapearViajeReportable', () => {
  it('prepara un viaje publicado para el formulario de reclamo', () => {
    expect(filaDesdeViaje({
      id: 'viaje-1',
      origen: 'Bell Ville',
      destino: 'Villa María',
      fecha_salida: '2026-11-10T12:00:00',
      fecha_salida_local: '2026-11-10T09:00:00',
      estado: 'publicado',
    })).toEqual({
      id: 'viaje-1',
      titulo: 'Bell Ville → Villa María',
      fecha: '2026-11-10T09:00:00',
      estado: 'publicado',
      rol: 'Conductor',
    });
  });

  it('prepara una solicitud de pasajero sin depender del DTO completo', () => {
    expect(filaDesdeSolicitud({
      viaje_id: 'viaje-2',
      origen: 'Villa María',
      destino: 'Córdoba',
      fecha_salida: '2026-11-11T08:00:00',
      creado: '2026-11-01T12:00:00',
      estado: 'pendiente',
    })).toEqual({
      id: 'viaje-2',
      titulo: 'Villa María → Córdoba',
      fecha: '2026-11-11T08:00:00',
      estado: 'pendiente',
      rol: 'Pasajero',
    });
  });
});
