// Archivo: mobile/src/presentation/components/IconoVehiculo.test.ts
import { obtenerNombreIconoVehiculo } from './IconoVehiculo';

describe('obtenerNombreIconoVehiculo', () => {
  it('usa un auto frontal para autos', () => {
    expect(obtenerNombreIconoVehiculo('auto')).toBe('car-front');
  });

  it('usa el frente de un colectivo para transporte de pasajeros', () => {
    expect(obtenerNombreIconoVehiculo('colectivo')).toBe('bus-front');
  });

  it('usa un auto frontal como alternativa visual para Trafic y van', () => {
    expect(obtenerNombreIconoVehiculo('trafic')).toBe('car-front');
  });

  it('usa el auto frontal cuando el tipo todavía no está informado', () => {
    expect(obtenerNombreIconoVehiculo(null)).toBe('car-front');
    expect(obtenerNombreIconoVehiculo(undefined)).toBe('car-front');
  });
});
