// Archivo: mobile/__tests__/useResultadosBusquedaInicio.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import type { Ride } from '../src/modules/viajes';
import { useResultadosBusquedaInicio } from '../src/presentation/hooks/useResultadosBusquedaInicio';

const FECHA_SALIDA_FUTURA = new Date(Date.now() + 86_400_000).toISOString();

function crearViaje(id: string, precio: number, asientosLibres = 3): Ride {
  return {
    id,
    conductor: 'Conductor',
    origen: 'Villa María',
    destino: 'Córdoba',
    salida: 'Mañana',
    fechaSalidaISO: FECHA_SALIDA_FUTURA,
    asientosLibres,
    precio,
    aceptaPaquetes: false,
    valoracion: 4.5,
  };
}

const viajes = [crearViaje('caro', 900), crearViaje('barato', 500), crearViaje('sin-asientos', 100, 0)];

type ResultadoBusqueda = ReturnType<typeof useResultadosBusquedaInicio>;

const opcionesBase = {
  viajes,
  usuarioId: null,
  asientosMinimos: '1',
  precioMaximo: '',
  franjaHorario: '' as const,
  tipoVehiculo: '' as const,
  aceptaMascotas: false,
  aceptaPaquetes: false,
  soloVerificados: false,
  claveBusquedaActual: 'origen:destino',
  claveUltimaBusqueda: 'origen:destino',
  cargando: false,
  error: null,
  busquedaEnCurso: false,
};

describe('useResultadosBusquedaInicio', () => {
  it('muestra primero el mejor equilibrio al abrir una búsqueda', () => {
    const viajesParaComparar = [
      {
        ...crearViaje('barato', 500, 1),
        valoracion: 3.4,
        conductorVerificado: false,
        conductorViajes: 0,
      },
      {
        ...crearViaje('equilibrado', 1000, 4),
        valoracion: 4.8,
        conductorVerificado: true,
        conductorViajes: 18,
      },
    ];
    const { result } = renderHook(() => useResultadosBusquedaInicio({
      ...opcionesBase,
      viajes: viajesParaComparar,
    }));

    expect(result.current.criterioOrdenamientoInicio).toBe('recomendado');
    expect(result.current.viajesVirtualizados.map(viaje => viaje.id))
      .toEqual(['equilibrado', 'barato']);
  });

  it('filtra preferencias visuales y ordena por precio', () => {
    const { result } = renderHook(() => useResultadosBusquedaInicio(opcionesBase));

    expect(result.current.viajesVirtualizados.map(viaje => viaje.id)).toEqual(['barato', 'caro']);
    act(() => result.current.alternarOrdenamientoInicio('precio'));
    expect(result.current.viajesVirtualizados.map(viaje => viaje.id)).toEqual(['barato', 'caro']);
    act(() => result.current.alternarOrdenamientoInicio('precio'));
    expect(result.current.viajesVirtualizados.map(viaje => viaje.id)).toEqual(['caro', 'barato']);
  });

  it('activa el ranking recomendado y conserva el equilibrio multicriterio en los resultados', () => {
    const viajesParaComparar = [
      {
        ...crearViaje('barato', 500, 1),
        valoracion: 3.4,
        conductorVerificado: false,
        conductorViajes: 0,
      },
      {
        ...crearViaje('equilibrado', 1000, 4),
        valoracion: 4.8,
        conductorVerificado: true,
        conductorViajes: 18,
      },
    ];
    const { result } = renderHook(() => useResultadosBusquedaInicio({
      ...opcionesBase,
      viajes: viajesParaComparar,
    }));

    act(() => result.current.alternarOrdenamientoInicio('recomendado'));

    expect(result.current.viajesVirtualizados.map(viaje => viaje.id))
      .toEqual(['equilibrado', 'barato']);
  });

  it('excluye las publicaciones del usuario actual de los resultados de búsqueda', () => {
    const { result } = renderHook(() => useResultadosBusquedaInicio({
      ...opcionesBase,
      usuarioId: 'conductor-actual',
      viajes: [
        { ...crearViaje('propio', 0), conductorId: 'conductor-actual' },
        { ...crearViaje('otro-conductor', 3200), conductorId: 'otro-conductor' },
      ],
    }));

    expect(result.current.viajesFiltrados.map(viaje => viaje.id)).toEqual(['otro-conductor']);
    expect(result.current.viajesVirtualizados.map(viaje => viaje.id)).toEqual(['otro-conductor']);
  });

  it('no vuelve a decidir la vigencia de los viajes recibidos del servidor', () => {
    const viajeConSalidaPasada = {
      ...crearViaje('ya-salio', 1000),
      fechaSalidaISO: '2020-01-01T10:00:00-03:00',
    };
    const { result } = renderHook(() => useResultadosBusquedaInicio({
      ...opcionesBase,
      viajes: [viajeConSalidaPasada],
    }));

    expect(result.current.viajesVirtualizados.map(viaje => viaje.id)).toEqual(['ya-salio']);
  });

  it('aplica asientos mínimos y precio máximo seleccionados en la búsqueda', () => {
    const { result } = renderHook(() => useResultadosBusquedaInicio({
      ...opcionesBase,
      asientosMinimos: '2',
      precioMaximo: '600',
    }));

    expect(result.current.viajesFiltrados.map(viaje => viaje.id)).toEqual(['barato']);
  });

  it('propone repartir tres pasajeros entre dos autos cuando ningún viaje tiene tres plazas', () => {
    const salida = new Date(Date.now() + 86_400_000);
    const autoDos = { ...crearViaje('auto-dos', 1800, 2), conductorId: 'conductora-1', fechaSalidaISO: salida.toISOString(), conductor: 'Ana' };
    const autoUno = { ...crearViaje('auto-uno', 1600, 1), conductorId: 'conductor-2', fechaSalidaISO: new Date(salida.getTime() + 25 * 60_000).toISOString(), conductor: 'Luis' };
    const { result } = renderHook(() => useResultadosBusquedaInicio({
      ...opcionesBase, viajes: [autoDos, autoUno], asientosMinimos: '3',
    }));

    expect(result.current.alternativaPasajeros?.asignaciones.map(item => [
      item.viaje.id, item.cantidadPasajeros,
    ])).toEqual([['auto-dos', 2], ['auto-uno', 1]]);
    expect(result.current.viajesFiltrados.map(viaje => viaje.id)).toEqual(['auto-dos', 'auto-uno']);
    expect(result.current.hayBusquedaSinResultados).toBe(false);
  });

  it('prioriza un viaje que admite a todo el grupo antes de mostrar una combinación', () => {
    const salida = new Date(Date.now() + 86_400_000);
    const viajesComparables = [
      { ...crearViaje('auto-dos', 1200, 2), conductorId: 'conductor-1', fechaSalidaISO: salida.toISOString() },
      { ...crearViaje('auto-uno', 1200, 1), conductorId: 'conductor-2', fechaSalidaISO: new Date(salida.getTime() + 20 * 60_000).toISOString() },
      { ...crearViaje('auto-tres', 3500, 3), conductorId: 'conductor-3', fechaSalidaISO: new Date(salida.getTime() + 35 * 60_000).toISOString() },
    ];
    const { result } = renderHook(() => useResultadosBusquedaInicio({
      ...opcionesBase, viajes: viajesComparables, asientosMinimos: '3',
    }));

    expect(result.current.alternativaPasajeros).toBeNull();
    expect(result.current.viajesFiltrados.map(viaje => viaje.id)).toEqual(['auto-tres']);
  });

  it('no combina viajes de rutas distintas o del mismo conductor', () => {
    const salida = new Date(Date.now() + 86_400_000);
    const viajesIncompatibles = [
      { ...crearViaje('auto-dos', 1200, 2), conductorId: 'conductor-1', fechaSalidaISO: salida.toISOString() },
      { ...crearViaje('mismo-conductor', 1200, 1), conductorId: 'conductor-1', fechaSalidaISO: new Date(salida.getTime() + 15 * 60_000).toISOString() },
      { ...crearViaje('otra-ruta', 1200, 1), conductorId: 'conductor-3', destino: 'Río Cuarto', fechaSalidaISO: new Date(salida.getTime() + 20 * 60_000).toISOString() },
    ];
    const { result } = renderHook(() => useResultadosBusquedaInicio({
      ...opcionesBase, viajes: viajesIncompatibles, asientosMinimos: '3',
    }));

    expect(result.current.alternativaPasajeros).toBeNull();
    expect(result.current.hayBusquedaSinResultados).toBe(true);
  });

  it('mantiene la etiqueta Buscar viajes incluso cuando hay resultados o se muestra el mapa', () => {
    const { result, rerender } = renderHook<ResultadoBusqueda, typeof opcionesBase>(
      props => useResultadosBusquedaInicio(props),
      { initialProps: opcionesBase },
    );

    expect(result.current.resultadosCorrespondenALaBusqueda).toBe(true);
    expect(result.current.etiquetaBotonBusqueda).toBe('Buscar viajes');

    act(() => result.current.setVistaResultados('mapa'));
    expect(result.current.etiquetaBotonBusqueda).toBe('Buscar viajes');

    act(() => result.current.setVistaResultados('lista'));
    expect(result.current.etiquetaBotonBusqueda).toBe('Buscar viajes');

    rerender({ ...opcionesBase, claveBusquedaActual: 'otra-ruta' });

    expect(result.current.resultadosCorrespondenALaBusqueda).toBe(false);
    expect(result.current.etiquetaBotonBusqueda).toBe('Buscar viajes');
  });

  it('cambia entre lista y mapa sin alterar los criterios de búsqueda', () => {
    const { result } = renderHook(() => useResultadosBusquedaInicio(opcionesBase));

    act(() => result.current.setVistaResultados('mapa'));

    expect(result.current.vistaResultados).toBe('mapa');
    expect(result.current.viajesVirtualizados.map(viaje => viaje.id)).toEqual(['barato', 'caro']);
  });
});
