// Archivo: mobile/__tests__/repetirBusquedaRecienteInicio.test.ts
import type { Animated } from 'react-native';
import type { BusquedaReciente } from '../src/modules/viajes';
import type { LocalidadArgentina } from '../src/modules/localidades';
import {
  repetirBusquedaReciente,
  type OpcionesRepetirBusquedaReciente,
} from '../src/presentation/hooks/repetirBusquedaRecienteInicio';

function referencia<T>(valor: T) {
  return { current: valor };
}

function valorAnimado() {
  return {
    stopAnimation: jest.fn(),
    setValue: jest.fn(),
  } as unknown as Animated.Value;
}

function preparar() {
  const origen = {
    id: 'villa-maria',
    nombre: 'Villa María',
    etiqueta: 'Villa María, Córdoba',
    provincia: 'Córdoba',
  } as LocalidadArgentina;
  const destino = {
    id: 'rosario',
    nombre: 'Rosario',
    etiqueta: 'Rosario, Santa Fe',
    provincia: 'Santa Fe',
  } as LocalidadArgentina;
  const busqueda: BusquedaReciente = {
    origen,
    destino,
    fecha: '2026-12-10',
    desde: '',
    hasta: '',
    fechaManual: true,
    evento: '',
    eventoElegido: null,
    asientosMinimos: '2',
    precioMaximo: '15000',
  };
  const setOrigen = jest.fn();
  const setDestino = jest.fn();
  const setFecha = jest.fn();
  const setDesde = jest.fn();
  const setHasta = jest.fn();
  const setFechaManual = jest.fn();
  const setEvento = jest.fn();
  const setEventoElegido = jest.fn();
  const setAsientosMinimos = jest.fn();
  const setPrecioMaximo = jest.fn();
  const setFranjaHorario = jest.fn();
  const setTipoVehiculo = jest.fn();
  const setAceptaMascotas = jest.fn();
  const setAceptaPaquetes = jest.fn();
  const setMasFiltros = jest.fn();
  const setSugerenciasOcultas = jest.fn();
  const setClaveUltimaBusqueda = jest.fn();
  const progresoFlujo = valorAnimado();
  const progresoAltura = valorAnimado();
  const progresoRellenoOrigen = valorAnimado();
  const progresoRellenoDestino = valorAnimado();
  const progresoConfirmacionOrigen = valorAnimado();
  const progresoConfirmacionDestino = valorAnimado();
  const progresoDestinoActivado = valorAnimado();
  const scrollToOffset = jest.fn();
  const establecerBusquedaEnCurso = jest.fn();
  const confirmarOrigen = jest.fn();
  const confirmarDestino = jest.fn();
  const registrarBusquedaReciente = jest.fn();
  const recargar = jest.fn().mockResolvedValue(undefined);
  const opciones: OpcionesRepetirBusquedaReciente = {
    busquedaEnCurso: false,
    referencias: {
      origen: referencia<LocalidadArgentina | null>(null),
      destino: referencia<LocalidadArgentina | null>(null),
      revisionOrigen: referencia(0),
      origenLimpiadoManualmente: referencia(true),
      origenFueUbicacionActual: referencia(true),
      secuenciaOrigen: referencia(true),
      precargando: referencia(false),
      procesando: referencia(false),
    },
    animaciones: {
      progresoFlujo,
      progresoAltura,
      progresoRellenoOrigen,
      progresoRellenoDestino,
      progresoConfirmacionOrigen,
      progresoConfirmacionDestino,
      progresoDestinoActivado,
      limpiarTemporizadoresOrigen: jest.fn(),
      establecerSecuenciaOrigen: jest.fn(),
      confirmarOrigen,
      confirmarDestino,
    },
    formulario: {
      setOrigen,
      setDestino,
      setFecha,
      setDesde,
      setHasta,
      setFechaManual,
      setEvento,
      setEventoElegido,
      setAsientosMinimos,
      setPrecioMaximo,
      setFranjaHorario,
      setTipoVehiculo,
      setAceptaMascotas,
      setAceptaPaquetes,
      setMasFiltros,
      setSugerenciasOcultas,
      setClaveUltimaBusqueda,
    },
    desplazamiento: {
      scrollToOffset,
      desplazamiento: referencia(900),
      margenSuperior: 16,
      programarFrame: (callback: () => void) => callback(),
    },
    establecerBusquedaEnCurso,
    rechazarRutaDuplicada: jest.fn(),
    registrarBusquedaReciente,
    recargar,
  };
  return {
    busqueda,
    opciones,
    setters: {
      setOrigen,setDestino,setFecha,setDesde,setHasta,setFechaManual,setEvento,
      setEventoElegido,setAsientosMinimos,setPrecioMaximo,setFranjaHorario,setTipoVehiculo,
      setAceptaMascotas,setAceptaPaquetes,setMasFiltros,
      setSugerenciasOcultas,setClaveUltimaBusqueda,
    },
    mocks: {
      scrollToOffset,establecerBusquedaEnCurso,confirmarOrigen,confirmarDestino,
      registrarBusquedaReciente,recargar,
    },
  };
}

describe('repetirBusquedaReciente', () => {
  afterEach(() => jest.useRealTimers());

  it('restaura el formulario, consulta los viajes y desplaza a los resultados', async () => {
    jest.useFakeTimers();
    const { busqueda, opciones, setters, mocks } = preparar();
    const operacion = repetirBusquedaReciente(busqueda, opciones);

    await jest.runAllTimersAsync();
    await operacion;

    expect(setters.setOrigen).toHaveBeenCalledWith(busqueda.origen);
    expect(setters.setDestino).toHaveBeenNthCalledWith(1, null);
    expect(setters.setDestino).toHaveBeenLastCalledWith(busqueda.destino);
    expect(setters.setFecha).toHaveBeenLastCalledWith('2026-12-10');
    expect(setters.setAsientosMinimos).toHaveBeenLastCalledWith('2');
    expect(setters.setPrecioMaximo).toHaveBeenLastCalledWith('15000');
    expect(setters.setFranjaHorario).toHaveBeenCalledWith('');
    expect(setters.setTipoVehiculo).toHaveBeenCalledWith('');
    expect(setters.setAceptaMascotas).toHaveBeenCalledWith(false);
    expect(setters.setAceptaPaquetes).toHaveBeenCalledWith(false);
    expect(mocks.registrarBusquedaReciente).toHaveBeenCalledWith(busqueda);
    expect(mocks.recargar).toHaveBeenCalledWith({
      origen: busqueda.origen.etiqueta,
      destino: busqueda.destino.etiqueta,
      evento: undefined,
      fecha: busqueda.fecha,
      desde: undefined,
      hasta: undefined,
    });
    expect(setters.setClaveUltimaBusqueda).toHaveBeenCalledWith(JSON.stringify([
      busqueda.origen.etiqueta,
      busqueda.destino.etiqueta,
      '',
      '2026-12-10',
      '',
      '',
      '2',
      '15000',
    ]));
    expect(mocks.scrollToOffset).toHaveBeenNthCalledWith(1, 0);
    expect(mocks.scrollToOffset).toHaveBeenNthCalledWith(2, 884);
    expect(mocks.establecerBusquedaEnCurso).toHaveBeenNthCalledWith(1, true);
    expect(mocks.establecerBusquedaEnCurso).toHaveBeenLastCalledWith(false);
    expect(opciones.referencias.procesando.current).toBe(false);
    expect(opciones.referencias.precargando.current).toBe(false);
  });

  it('rechaza una búsqueda reciente con origen y destino iguales', async () => {
    const { busqueda, opciones, mocks } = preparar();
    const duplicada = {
      ...busqueda,
      destino: busqueda.origen,
    };

    await repetirBusquedaReciente(duplicada, opciones);

    expect(opciones.rechazarRutaDuplicada).toHaveBeenCalledTimes(1);
    expect(mocks.establecerBusquedaEnCurso).not.toHaveBeenCalled();
    expect(mocks.recargar).not.toHaveBeenCalled();
    expect(opciones.referencias.procesando.current).toBe(false);
  });
});
