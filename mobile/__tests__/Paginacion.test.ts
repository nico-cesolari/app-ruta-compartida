// Archivo: mobile/__tests__/Paginacion.test.ts
import { obtenerElementosDePagina } from '../src/presentation/utils/Paginacion';

describe('paginación de resultados', () => {
  it('limita cada página a diez elementos y permite recorrer las siguientes', () => {
    const viajes = Array.from({ length: 23 }, (_, indice) => indice + 1);

    expect(obtenerElementosDePagina(viajes, 1)).toEqual(viajes.slice(0, 10));
    expect(obtenerElementosDePagina(viajes, 2)).toEqual(viajes.slice(10, 20));
    expect(obtenerElementosDePagina(viajes, 3)).toEqual(viajes.slice(20, 23));
  });

  it('normaliza páginas inválidas y no devuelve elementos fuera del rango', () => {
    const viajes = Array.from({ length: 12 }, (_, indice) => indice + 1);

    expect(obtenerElementosDePagina(viajes, 0)).toEqual(viajes.slice(0, 10));
    expect(obtenerElementosDePagina(viajes, -3)).toEqual(viajes.slice(0, 10));
    expect(obtenerElementosDePagina(viajes, 5)).toEqual([]);
    expect(obtenerElementosDePagina(viajes, 1, 0)).toEqual(viajes.slice(0, 10));
  });
});
