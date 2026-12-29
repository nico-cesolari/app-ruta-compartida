// Archivo: mobile/__tests__/usePaginacionResultadosInicio.test.ts
import { act, renderHook } from '@testing-library/react-native';
import { usePaginacionResultadosInicio } from '../src/presentation/hooks/usePaginacionResultadosInicio';

describe('usePaginacionResultadosInicio', () => {
  it('calcula los elementos y el rango visibles de la página actual', () => {
    const elementos = Array.from({ length: 23 }, (_, indice) => indice + 1);
    const resultado = renderHook(() => usePaginacionResultadosInicio({
      elementos,
      paginaActual: 2,
      setPaginaActual: jest.fn(),
      elementosPorPagina: 10,
      hayMas: false,
      cargandoMas: false,
      cargarMas: jest.fn().mockResolvedValue(false),
      desplazarAResultados: jest.fn(),
    }));

    expect(resultado.result.current.cantidadPaginasViajes).toBe(3);
    expect(resultado.result.current.paginaViajesSegura).toBe(2);
    expect(resultado.result.current.viajesPaginaActual).toEqual(elementos.slice(10, 20));
    expect(resultado.result.current.primerViajeVisible).toBe(11);
    expect(resultado.result.current.ultimoViajeVisible).toBe(20);
    expect(resultado.result.current.paginasViajesVisibles).toEqual([1, 2, 3]);
  });

  it('mantiene acotada la página cuando disminuye la cantidad de resultados', () => {
    const servicios = {
      paginaActual: 4,
      setPaginaActual: jest.fn(),
      elementosPorPagina: 10,
      hayMas: false,
      cargandoMas: false,
      cargarMas: jest.fn().mockResolvedValue(false),
      desplazarAResultados: jest.fn(),
    };
    let elementos = Array.from({ length: 35 }, (_, indice) => indice);

    const resultado = renderHook(() => usePaginacionResultadosInicio({
      ...servicios,
      elementos,
    }));

    elementos = Array.from({ length: 12 }, (_, indice) => indice);
    resultado.rerender(undefined);

    expect(resultado.result.current.cantidadPaginasViajes).toBe(2);
    expect(resultado.result.current.paginaViajesSegura).toBe(2);
    expect(resultado.result.current.viajesPaginaActual).toEqual([10, 11]);
  });

  it('carga el siguiente bloque solo al solicitar la página posterior a la última', async () => {
    const setPaginaActual = jest.fn();
    const desplazarAResultados = jest.fn();
    const cargarMas = jest.fn().mockResolvedValue(true);
    const resultado = renderHook(() => usePaginacionResultadosInicio({
      elementos: Array.from({ length: 10 }, (_, indice) => indice),
      paginaActual: 1,
      setPaginaActual,
      elementosPorPagina: 10,
      hayMas: true,
      cargandoMas: false,
      cargarMas,
      desplazarAResultados,
    }));

    await act(async () => resultado.result.current.navegarPaginaViajes(2));

    expect(cargarMas).toHaveBeenCalledTimes(1);
    expect(setPaginaActual).toHaveBeenCalledWith(2);
    expect(desplazarAResultados).toHaveBeenCalledTimes(1);
  });

  it('no solicita más resultados si ya existe una carga en curso', async () => {
    const cargarMas = jest.fn().mockResolvedValue(true);
    const resultado = renderHook(() => usePaginacionResultadosInicio({
      elementos: [1, 2],
      paginaActual: 1,
      setPaginaActual: jest.fn(),
      elementosPorPagina: 10,
      hayMas: true,
      cargandoMas: true,
      cargarMas,
      desplazarAResultados: jest.fn(),
    }));

    await act(async () => resultado.result.current.navegarPaginaViajes(2));

    expect(cargarMas).not.toHaveBeenCalled();
  });
});
