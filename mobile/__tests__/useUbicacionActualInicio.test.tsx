// Archivo: mobile/__tests__/useUbicacionActualInicio.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useRef, useState } from 'react';
import { Animated } from 'react-native';
import type { LocalidadArgentina } from '../src/modules/localidades';
import type { ServiciosInicio } from '../src/presentation/hooks/useServiciosInicio';
import { useUbicacionActualInicio } from '../src/presentation/hooks/useUbicacionActualInicio';

jest.mock('../src/modules/viajes', () => ({
  obtenerUbicacionActual: jest.fn(),
  mensajeUbicacionLegible: jest.fn(error => (
    error instanceof Error ? error.message : 'Error de ubicación'
  )),
}));

const ubicacionActual: LocalidadArgentina = {
  id: 'villa-maria',
  nombre: 'Villa María',
  provincia: 'Córdoba',
  etiqueta: 'Villa María, Córdoba',
};

function promesaDiferida<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: unknown) => void;
  const promesa = new Promise<T>((resolve, reject) => {
    resolver = resolve;
    rechazar = reject;
  });
  return { promesa, resolver, rechazar };
}

function preparar({
  destino = null,
  consultarPermiso = jest.fn().mockResolvedValue('concedido'),
}: {
  destino?: LocalidadArgentina | null;
  consultarPermiso?: jest.Mock;
} = {}) {
  const rechazarRutaDuplicada = jest.fn();
  const registrarLocalidad = jest.fn().mockResolvedValue(undefined);
  const pedirPermisoUbicacion = jest.fn().mockResolvedValue('concedido');
  const completarRellenoOrigen = jest.fn();
  const limpiarTemporizadoresOrigen = jest.fn();
  const hook = renderHook(() => {
    const [origen, setOrigen] = useState<LocalidadArgentina | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [usandoUbicacion, setUsandoUbicacion] = useState(false);
    const [mostrarPermiso, setMostrarPermiso] = useState(false);
    const [localidadEditando, setLocalidadEditando] = useState<'origen' | 'destino' | null>('origen');
    const [sugerenciasOcultas, setSugerenciasOcultas] = useState(true);
    const [origenConfirmado, setOrigenConfirmado] = useState(true);
    const [secuenciaActiva, setSecuenciaActiva] = useState(true);
    const referencias = {
      origenSeleccionadoRef: useRef<LocalidadArgentina | null>(null),
      destinoSeleccionadoRef: useRef<LocalidadArgentina | null>(destino),
      revisionOrigenRef: useRef(0),
      origenFueUbicacionActual: useRef(false),
      origenLimpiadoManualmente: useRef(false),
    };
    const [animaciones] = useState(() => ({
      progresoRellenoOrigen: new Animated.Value(0),
      progresoRellenoDestino: new Animated.Value(0),
      progresoConfirmacionOrigen: new Animated.Value(0),
      progresoConfirmacionDestino: new Animated.Value(0),
      progresoDestinoActivado: new Animated.Value(0),
    }));
    const [secuencia] = useState(() => ({
      secuenciaOrigenRef: { current: true },
      iniciarFlujoOrigen: jest.fn(),
      limpiarTemporizadoresOrigen,
      completarRellenoOrigen,
      animarConfirmacionDestino: jest.fn(),
    }));
    const servicios = {
      consultarPermisoUbicacion: consultarPermiso,
      pedirPermisoUbicacion,
    } as unknown as ServiciosInicio;
    const usarUbicacionActual = useUbicacionActualInicio({
      referencias,
      animaciones,
      secuencia,
      servicios,
      registrarLocalidad,
      rechazarRutaDuplicada,
      setError,
      setLocalidadEditando,
      setMostrarPermiso,
      setOrigen,
      setOrigenConfirmado,
      setSecuenciaOrigenActiva: setSecuenciaActiva,
      setSugerenciasOcultas,
      setUbicacion: jest.fn(),
      setUsandoUbicacion,
    });
    return {
      usarUbicacionActual,
      origen,
      error,
      usandoUbicacion,
      mostrarPermiso,
      localidadEditando,
      sugerenciasOcultas,
      origenConfirmado,
      secuenciaActiva,
      referencias,
    };
  });
  return {
    ...hook,
    consultarPermiso,
    pedirPermisoUbicacion,
    rechazarRutaDuplicada,
    registrarLocalidad,
    completarRellenoOrigen,
    limpiarTemporizadoresOrigen,
  };
}

describe('useUbicacionActualInicio', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('descarta una consulta de permisos si el origen cambia mientras espera', async () => {
    const permisos = promesaDiferida<'concedido' | 'pendiente' | 'denegado'>();
    const consultarPermiso = jest.fn(() => permisos.promesa);
    const { result, consultarPermiso: consultar } = preparar({ consultarPermiso });

    let solicitud!: Promise<LocalidadArgentina | null>;
    act(() => {
      solicitud = result.current.usarUbicacionActual();
    });
    expect(consultar).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.referencias.revisionOrigenRef.current += 1;
    });
    await act(async () => {
      permisos.resolver('concedido');
      await solicitud;
    });

    expect(result.current.origen).toBeNull();
    expect(result.current.usandoUbicacion).toBe(false);
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(require('../src/modules/viajes').obtenerUbicacionActual).not.toHaveBeenCalled();
  });

  it('maneja errores al consultar el permiso sin dejar una promesa rechazada', async () => {
    const consultarPermiso = jest.fn().mockRejectedValue(new Error('Permiso no disponible'));
    const { result } = preparar({ consultarPermiso });

    await act(async () => {
      await expect(result.current.usarUbicacionActual()).resolves.toBeNull();
    });

    expect(result.current.error).toBe('Permiso no disponible');
    expect(result.current.usandoUbicacion).toBe(false);
  });

  it('no selecciona como origen una localidad igual al destino vigente', async () => {
    const viajes = require('../src/modules/viajes');
    viajes.obtenerUbicacionActual.mockResolvedValue({
      latitud: -32.4,
      longitud: -63.2,
      localidad: ubicacionActual,
    });
    const { result, rechazarRutaDuplicada, registrarLocalidad } = preparar({
      destino: { ...ubicacionActual, etiqueta: 'Villa Maria, Cordoba' },
    });

    await act(async () => {
      await result.current.usarUbicacionActual(true);
    });

    expect(rechazarRutaDuplicada).toHaveBeenCalledTimes(1);
    expect(result.current.origen).toBeNull();
    expect(registrarLocalidad).not.toHaveBeenCalled();
    expect(result.current.usandoUbicacion).toBe(false);
  });

  it('guarda la localidad encontrada y finaliza el estado de carga', async () => {
    const viajes = require('../src/modules/viajes');
    viajes.obtenerUbicacionActual.mockResolvedValue({
      latitud: -32.4,
      longitud: -63.2,
      localidad: ubicacionActual,
    });
    const { result, registrarLocalidad, completarRellenoOrigen } = preparar();

    await act(async () => {
      await result.current.usarUbicacionActual(true);
    });

    expect(result.current.origen).toEqual(ubicacionActual);
    expect(result.current.referencias.origenSeleccionadoRef.current).toEqual(ubicacionActual);
    expect(result.current.referencias.origenFueUbicacionActual.current).toBe(true);
    expect(registrarLocalidad).toHaveBeenCalledWith(ubicacionActual);
    expect(completarRellenoOrigen).toHaveBeenCalledTimes(1);
    expect(result.current.usandoUbicacion).toBe(false);
  });
});
