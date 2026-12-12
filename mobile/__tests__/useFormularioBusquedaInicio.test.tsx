// Archivo: mobile/__tests__/useFormularioBusquedaInicio.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useFormularioBusquedaInicio } from '../src/presentation/hooks/useFormularioBusquedaInicio';
import type { LocalidadArgentina } from '../src/modules/localidades';

const cordoba: LocalidadArgentina = {
  id: 'cordoba',
  nombre: 'Córdoba',
  provincia: 'Córdoba',
  etiqueta: 'Córdoba, Córdoba',
};

const rosario: LocalidadArgentina = {
  id: 'rosario',
  nombre: 'Rosario',
  provincia: 'Santa Fe',
  etiqueta: 'Rosario, Santa Fe',
};

describe('useFormularioBusquedaInicio', () => {
  it('inicia sin una búsqueda válida ni filtros activos', () => {
    const { result } = renderHook(() => useFormularioBusquedaInicio());

    expect(result.current.puedeBuscar).toBe(false);
    expect(result.current.fechaFiltro).toBe('');
    expect(result.current.fechaBusquedaCompleta).toBe(false);
    expect(result.current.cantidadFiltrosSecundariosActivos).toBe(0);
    expect(result.current.hayFiltrosParaBorrar).toBe(false);
  });

  it('permite buscar con un solo criterio, sin exigir origen y destino juntos', () => {
    const { result } = renderHook(() => useFormularioBusquedaInicio());

    act(() => result.current.setOrigenSeleccionado(cordoba));
    expect(result.current.puedeBuscar).toBe(true);

    act(() => {
      result.current.setOrigenSeleccionado(null);
      result.current.setFecha('2026-12-01');
      result.current.setFechaManual(true);
    });
    expect(result.current.puedeBuscar).toBe(true);

    act(() => {
      result.current.setFecha('');
      result.current.setEvento('Festival');
    });
    expect(result.current.puedeBuscar).toBe(true);
  });

  it('habilita la búsqueda cuando hay localidades distintas', () => {
    const { result } = renderHook(() => useFormularioBusquedaInicio());

    act(() => {
      result.current.setOrigenSeleccionado(cordoba);
      result.current.setDestinoSeleccionado(rosario);
    });

    expect(result.current.puedeBuscar).toBe(true);
    expect(result.current.rutaCompleta).toBe(true);
    expect(result.current.destinosIguales).toBe(false);
    expect(result.current.hayFiltrosParaBorrar).toBe(true);
  });

  it('rechaza una ruta cuyo origen y destino representan la misma localidad', () => {
    const { result } = renderHook(() => useFormularioBusquedaInicio());

    act(() => {
      result.current.setOrigenSeleccionado(cordoba);
      result.current.setDestinoSeleccionado({
        ...cordoba,
        id: 'cordoba-alias',
        etiqueta: ' cordoba, CÓRDOBA ',
      });
    });

    expect(result.current.destinosIguales).toBe(true);
    expect(result.current.puedeBuscar).toBe(false);
  });

  it('considera completa una búsqueda con fecha puntual o rango válido', () => {
    const { result } = renderHook(() => useFormularioBusquedaInicio());

    act(() => {
      result.current.setFecha('2026-12-01');
      result.current.setFechaManual(true);
    });
    expect(result.current.fechaBusquedaCompleta).toBe(true);

    act(() => {
      result.current.setFecha('');
      result.current.setDesde('2026-12-01');
      result.current.setHasta('2026-12-10');
    });
    expect(result.current.fechaBusquedaCompleta).toBe(true);
  });

  it('cuenta solo los filtros secundarios y crea una clave sensible a todos los criterios', () => {
    const { result } = renderHook(() => useFormularioBusquedaInicio());
    const claveInicial = result.current.claveBusquedaActual;

    act(() => {
      result.current.setEvento('Festival');
      result.current.setPrecioMaximo('15000');
      result.current.setAsientosMinimos('2');
    });

    expect(result.current.cantidadFiltrosSecundariosActivos).toBe(2);
    expect(result.current.claveBusquedaActual).not.toBe(claveInicial);
    expect(result.current.hayFiltrosParaBorrar).toBe(true);
  });
});
