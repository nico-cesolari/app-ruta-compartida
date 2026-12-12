// Archivo: mobile/src/presentation/utils/__tests__/FormularioVehiculo.test.ts
import { hayCambiosFormularioVehiculo, type BorradorVehiculo } from '../FormularioVehiculo';

const borrador: BorradorVehiculo = {
  marca: '',
  modelo: '',
  version: '',
  identificacionLegada: null,
  tipoVehiculo: 'auto',
  anio: '2026',
  patente: '',
  color: '',
  fotoActual: null,
  fotoNueva: null,
};

describe('hayCambiosFormularioVehiculo', () => {
  it('no marca cambios en un formulario nuevo sin tocar', () => {
    expect(hayCambiosFormularioVehiculo(borrador, { ...borrador })).toBe(false);
  });

  it('ignora espacios exteriores y diferencias de formato de patente', () => {
    expect(hayCambiosFormularioVehiculo(borrador, {
      ...borrador,
      marca: '  Toyota ',
      modelo: ' Corolla ',
      patente: 'ab 123 cd',
    })).toBe(true);
    expect(hayCambiosFormularioVehiculo(
      { ...borrador, patente: 'AB123CD' },
      { ...borrador, patente: 'AB-123-CD' },
    )).toBe(false);
  });

  it('detecta cambios en los datos y tipo de vehículo', () => {
    expect(hayCambiosFormularioVehiculo(borrador, {
      ...borrador,
      tipoVehiculo: 'trafic',
    })).toBe(true);
    expect(hayCambiosFormularioVehiculo(borrador, {
      ...borrador,
      color: 'Blanco',
    })).toBe(true);
  });

  it('detecta el reemplazo de foto aunque los demás campos no cambien', () => {
    expect(hayCambiosFormularioVehiculo(borrador, {
      ...borrador,
      fotoNueva: 'data:image/jpeg;base64,abc',
    })).toBe(true);
  });

  it('permite detectar cambios de una ficha existente', () => {
    const inicial = {
      ...borrador,
      marca: 'Toyota',
      modelo: 'Corolla',
      patente: 'AB123CD',
      fotoActual: 'https://example.test/vehiculo.jpg',
    };
    expect(hayCambiosFormularioVehiculo(inicial, {
      ...inicial,
      anio: '2025',
    })).toBe(true);
    expect(hayCambiosFormularioVehiculo(inicial, { ...inicial })).toBe(false);
  });
});
