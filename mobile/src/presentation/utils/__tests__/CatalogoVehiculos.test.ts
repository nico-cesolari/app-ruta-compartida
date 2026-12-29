// Archivo: mobile/src/presentation/utils/__tests__/CatalogoVehiculos.test.ts
import {
  obtenerSugerenciasMarcas,
  obtenerSugerenciasModelos,
  separarMarcaModelo,
} from '../CatalogoVehiculos';

describe('CatalogoVehiculos', () => {
  it('sugiere marcas ignorando diferencias de mayúsculas y acentos', () => {
    expect(obtenerSugerenciasMarcas('auto', 'toyot')).toContain('Toyota');
    expect(obtenerSugerenciasMarcas('auto', 'citroen')).toContain('Citroën');
  });

  it('filtra los modelos según la marca seleccionada', () => {
    expect(obtenerSugerenciasModelos('auto', 'Toyota', 'cor')).toContain('Corolla');
    expect(obtenerSugerenciasModelos('auto', 'Marca personalizada')).toEqual([]);
  });

  it('reconoce marca y modelo en fichas antiguas sin campos separados', () => {
    expect(separarMarcaModelo('auto', null, null, 'Toyota Corolla')).toEqual({
      marca: 'Toyota',
      modelo: 'Corolla',
      identificacionLegada: null,
    });
  });

  it('conserva la descripción histórica cuando no puede separar la marca con seguridad', () => {
    expect(separarMarcaModelo('auto', null, null, 'Vehículo especial artesanal')).toEqual({
      marca: '',
      modelo: '',
      identificacionLegada: 'Vehículo especial artesanal',
    });
  });

  it('prioriza los campos estructurados que ya están guardados', () => {
    expect(separarMarcaModelo('auto', 'Changan', 'CS55 Plus', 'Texto anterior')).toEqual({
      marca: 'Changan',
      modelo: 'CS55 Plus',
      identificacionLegada: null,
    });
  });

  it('reconoce marcas antiguas con o sin guion', () => {
    expect(separarMarcaModelo('auto', null, null, 'Mercedes Benz Sprinter')).toEqual({
      marca: 'Mercedes-Benz',
      modelo: 'Sprinter',
      identificacionLegada: null,
    });
  });

  it('sugiere marcas y modelos para camiones', () => {
    expect(obtenerSugerenciasMarcas('camion', 'scania')).toContain('Scania');
    expect(obtenerSugerenciasModelos('camion', 'Iveco', 's-way')).toContain('S-Way');
  });
});
