// Archivo: mobile/__tests__/useFiltrosAlertasConductor.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import type { AlertaRuta } from '../src/presentation/utils/TiposSolicitudesViaje';
import { useFiltrosAlertasConductor } from '../src/presentation/hooks/useFiltrosAlertasConductor';

const alertas: AlertaRuta[] = [
  { id: 'a', origen: 'Córdoba', destino: 'Villa María', fecha_salida: '2026-12-29', estado: 'activa' },
  { id: 'b', origen: 'Bell Ville', destino: 'Villa María', fecha_salida: '2026-12-30', estado: 'activa' },
  { id: 'c', origen: 'Córdoba', destino: 'Rosario', fecha_salida: '2026-12-31', estado: 'activa' },
];

describe('useFiltrosAlertasConductor', () => {
  it('filtra por localidad sin distinguir acentos y agrupa los resultados', () => {
    const { result } = renderHook(() => useFiltrosAlertasConductor({
      alertas,
      esConductor: true,
    }));

    act(() => result.current.setBusqueda('CORDOBA'));

    expect(result.current.alertasFiltradas.map(alerta => alerta.id)).toEqual(['a', 'c']);
    expect(result.current.gruposAlertas).toHaveLength(2);
    expect(result.current.filtrosActivos).toBe(true);
  });

  it('aplica fechas inclusivas y ajusta el extremo opuesto para no invertir el rango', () => {
    const { result } = renderHook(() => useFiltrosAlertasConductor({
      alertas,
      esConductor: true,
    }));

    act(() => result.current.abrirSelectorFechaFiltro('desde'));
    act(() => result.current.setFechaTemporalFiltro(new Date(2026, 11, 30, 12)));
    act(() => result.current.confirmarFechaFiltro());

    expect(result.current.fechaDesdeFiltro).toBe('2026-12-30');
    expect(result.current.alertasFiltradas.map(alerta => alerta.id)).toEqual(['b', 'c']);

    act(() => result.current.abrirSelectorFechaFiltro('hasta'));
    act(() => result.current.setFechaTemporalFiltro(new Date(2026, 11, 29, 12)));
    act(() => result.current.confirmarFechaFiltro());

    expect(result.current.fechaDesdeFiltro).toBe('2026-12-29');
    expect(result.current.fechaHastaFiltro).toBe('2026-12-29');
    expect(result.current.alertasFiltradas.map(alerta => alerta.id)).toEqual(['a']);
    expect(result.current.campoFechaFiltro).toBeNull();
  });

  it('limpia búsqueda y fechas sin alterar el listado recibido', () => {
    const { result } = renderHook(() => useFiltrosAlertasConductor({
      alertas,
      esConductor: true,
    }));

    act(() => result.current.setBusqueda('Rosario'));
    act(() => result.current.abrirSelectorFechaFiltro('desde'));
    act(() => result.current.setFechaTemporalFiltro(new Date(2026, 11, 31, 12)));
    act(() => result.current.confirmarFechaFiltro());
    act(() => result.current.limpiarFiltrosAlertas());

    expect(result.current.busqueda).toBe('');
    expect(result.current.fechaDesdeFiltro).toBe('');
    expect(result.current.fechaHastaFiltro).toBe('');
    expect(result.current.filtrosActivos).toBe(false);
    expect(result.current.alertasFiltradas).toHaveLength(3);
  });

  it('no expone alertas de demanda al pasajero', () => {
    const { result } = renderHook(() => useFiltrosAlertasConductor({
      alertas,
      esConductor: false,
    }));

    expect(result.current.alertasFiltradas).toEqual([]);
    expect(result.current.gruposAlertas).toEqual([]);
  });
});
