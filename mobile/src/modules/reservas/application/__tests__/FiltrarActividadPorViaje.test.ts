// Archivo: mobile/src/modules/reservas/application/__tests__/FiltrarActividadPorViaje.test.ts
import { filtrarActividadesPorViaje } from '../FiltrarActividadPorViaje';

describe('filtrarActividadesPorViaje', () => {
  const actividades = [
    { tipo: 'reserva', solicitud: { id: 'reserva-1', viaje_id: 'viaje-1' } },
    { tipo: 'reserva', solicitud: { id: 'reserva-2', viaje_id: 'viaje-2' } },
    { tipo: 'paquete', paquete: { id: 'paquete-1' } },
  ];

  it('mantiene solo reservas del viaje solicitado y excluye otros tipos de actividad', () => {
    expect(filtrarActividadesPorViaje(actividades, 'viaje-1')).toEqual([
      actividades[0],
    ]);
  });

  it('no altera la lista cuando no hay un viaje seleccionado', () => {
    expect(filtrarActividadesPorViaje(actividades)).toEqual(actividades);
    expect(filtrarActividadesPorViaje(actividades, null)).toEqual(actividades);
  });

  it('devuelve una lista vacía si no existe actividad para el viaje', () => {
    expect(filtrarActividadesPorViaje(actividades, 'viaje-inexistente')).toEqual([]);
  });
});
