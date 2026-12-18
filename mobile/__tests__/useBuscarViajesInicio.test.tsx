// Archivo: mobile/__tests__/useBuscarViajesInicio.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useBuscarViajesInicio } from '../src/presentation/hooks/useBuscarViajesInicio';

const origen = {
  id: 'origen',
  nombre: 'Villa María',
  provincia: 'Córdoba',
  etiqueta: 'Villa María, Córdoba',
};
const destino = {
  id: 'destino',
  nombre: 'Rosario',
  provincia: 'Santa Fe',
  etiqueta: 'Rosario, Santa Fe',
};

function crearOpciones(overrides: Partial<Parameters<typeof useBuscarViajesInicio>[0]> = {}): Parameters<typeof useBuscarViajesInicio>[0] {
  return {
    recargar: jest.fn().mockResolvedValue(undefined),
    origen,
    destino,
    evento: '',
    eventoElegido: null,
    fecha: '2026-12-10',
    desde: '',
    hasta: '',
    fechaManual: true,
    asientosMinimos: '2',
    precioMaximo: '15000',
    franjaHorario: '',
    tipoVehiculo: '',
    aceptaMascotas: false,
    aceptaPaquetes: false,
    soloVerificados: false,
    registrarBusquedaReciente: jest.fn(),
    desplazarAResultados: jest.fn(),
    sacudirOrigen: jest.fn(),
    sacudirDestino: jest.fn(),
    ...overrides,
  };
}

describe('useBuscarViajesInicio', () => {
  it('valida, consulta, guarda la búsqueda y desplaza a resultados', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useBuscarViajesInicio(opciones));

    await act(async () => result.current.buscar(false));

    expect(opciones.recargar).toHaveBeenCalledWith({
      origen: 'Villa María, Córdoba',
      destino: 'Rosario, Santa Fe',
      evento: undefined,
      fecha: '2026-12-10',
      desde: undefined,
      hasta: undefined,
      asientos_minimos: 2,
    });
    expect(opciones.registrarBusquedaReciente).toHaveBeenCalledWith(expect.objectContaining({
      origen,
      destino,
      fechaManual: true,
      asientosMinimos: '2',
      precioMaximo: '15000',
    }));
    expect(result.current.claveUltimaBusqueda).toBe(JSON.stringify([
      origen.etiqueta, destino.etiqueta, '', '2026-12-10', '', '', '2', '15000', '', '', false, false, false,
    ]));
    expect(opciones.desplazarAResultados).toHaveBeenCalledTimes(1);
    expect(result.current.busquedaEnCurso).toBe(false);
  });

  it('envía los filtros secundarios al backend antes de paginar', async () => {
    const opciones = crearOpciones({
      franjaHorario: 'tarde',
      tipoVehiculo: 'trafic',
      aceptaMascotas: true,
      aceptaPaquetes: true,
    });
    const { result } = renderHook(() => useBuscarViajesInicio(opciones));

    await act(async () => result.current.buscar(false));

    expect(opciones.recargar).toHaveBeenCalledWith(expect.objectContaining({
      asientos_minimos: 2,
      franja_horaria: 'tarde',
      tipo_vehiculo: 'trafic',
      acepta_mascotas: true,
      acepta_paquetes: true,
    }));
  });

  it('consulta viajes cuando solo se indicó el origen', async () => {
    const opciones = crearOpciones({ destino: null });
    const { result } = renderHook(() => useBuscarViajesInicio(opciones));
    await act(async () => result.current.buscar(false));
    expect(opciones.recargar).toHaveBeenCalledWith({
      origen: 'Villa María, Córdoba', destino: undefined, evento: undefined,
      fecha: '2026-12-10', desde: undefined, hasta: undefined, asientos_minimos: 2,
    });
    expect(opciones.registrarBusquedaReciente).not.toHaveBeenCalled();
    expect(opciones.sacudirOrigen).not.toHaveBeenCalled();
    expect(opciones.sacudirDestino).not.toHaveBeenCalled();
  });

  it('consulta viajes con una fecha aunque no se haya indicado una localidad', async () => {
    const opciones = crearOpciones({ origen: null, destino: null });
    const { result } = renderHook(() => useBuscarViajesInicio(opciones));
    await act(async () => result.current.buscar(false));
    expect(opciones.recargar).toHaveBeenCalledWith({
      origen: undefined, destino: undefined, evento: undefined,
      fecha: '2026-12-10', desde: undefined, hasta: undefined, asientos_minimos: 2,
    });
  });

  it('no usa la fecha inicial predeterminada como filtro si no fue seleccionada manualmente', async () => {
    const opciones = crearOpciones({ origen, destino: null, fechaManual: false });
    const { result } = renderHook(() => useBuscarViajesInicio(opciones));
    await act(async () => result.current.buscar(false));
    expect(opciones.recargar).toHaveBeenCalledWith({
      origen: 'Villa María, Córdoba', destino: undefined, evento: undefined,
      fecha: undefined, desde: undefined, hasta: undefined, asientos_minimos: 2,
    });
  });

  it('permite consultar con solo el filtro de conductores verificados', async () => {
    const opciones = crearOpciones({ origen: null, destino: null, fechaManual: false, asientosMinimos: '1', precioMaximo: '', soloVerificados: true });
    const { result } = renderHook(() => useBuscarViajesInicio(opciones));
    await act(async () => result.current.buscar(false));
    expect(opciones.recargar).toHaveBeenCalledWith({
      origen: undefined, destino: undefined, evento: undefined,
      fecha: undefined, desde: undefined, hasta: undefined,
    });
  });

  it('no consulta cuando no hay ningún criterio', async () => {
    const opciones = crearOpciones({
      origen: null, destino: null, fecha: '', asientosMinimos: '1', precioMaximo: '',
    });
    const { result } = renderHook(() => useBuscarViajesInicio(opciones));
    await act(async () => result.current.buscar(false));
    expect(opciones.recargar).not.toHaveBeenCalled();
  });

  it('evita consultar si la ruta apunta a la misma localidad con distinto formato', async () => {
    const opciones = crearOpciones({
      destino: { ...origen, id: 'otra-id', etiqueta: 'villa maria, cordoba' },
    });
    const { result } = renderHook(() => useBuscarViajesInicio(opciones));

    await act(async () => result.current.buscar(false));

    expect(opciones.recargar).not.toHaveBeenCalled();
    expect(opciones.sacudirDestino).toHaveBeenCalledTimes(1);
  });

  it('solo vuelve a los resultados cuando la búsqueda ya corresponde a los filtros', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useBuscarViajesInicio(opciones));

    await act(async () => result.current.buscar(true));

    expect(opciones.recargar).not.toHaveBeenCalled();
    expect(opciones.desplazarAResultados).toHaveBeenCalledTimes(1);
    expect(opciones.registrarBusquedaReciente).not.toHaveBeenCalled();
  });

  it('bloquea dobles consultas simultáneas', async () => {
    let liberar: (() => void) | undefined;
    const pendiente = new Promise<void>(resolve => { liberar = resolve; });
    const opciones = crearOpciones({ recargar: jest.fn().mockReturnValue(pendiente) });
    const { result } = renderHook(() => useBuscarViajesInicio(opciones));

    let primera!: Promise<void>;
    act(() => { primera = result.current.buscar(false); });
    await act(async () => { await result.current.buscar(false); });
    expect(opciones.recargar).toHaveBeenCalledTimes(1);
    expect(result.current.busquedaEnCurso).toBe(true);

    await act(async () => {
      liberar?.();
      await primera;
    });
    expect(result.current.busquedaEnCurso).toBe(false);
  });
});
