// Archivo: mobile/__tests__/useSeleccionarLocalidadInicio.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useRef, useState } from 'react';
import { Animated } from 'react-native';
import type { LocalidadArgentina } from '../src/modules/localidades';
import { useSeleccionarLocalidadInicio } from '../src/presentation/hooks/useSeleccionarLocalidadInicio';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn().mockResolvedValue(undefined),
}));

const villaMaria: LocalidadArgentina = {
  id: 'villa-maria',
  nombre: 'Villa María',
  provincia: 'Córdoba',
  etiqueta: 'Villa María, Córdoba',
};
const bellVille: LocalidadArgentina = {
  id: 'bell-ville',
  nombre: 'Bell Ville',
  provincia: 'Córdoba',
  etiqueta: 'Bell Ville, Córdoba',
};

function preparar(origen: LocalidadArgentina | null = null, destino: LocalidadArgentina | null = null) {
  const registrarLocalidad = jest.fn().mockResolvedValue(undefined);
  const rechazarRutaDuplicada = jest.fn();
  const limpiarRechazoRuta = jest.fn();
  const iniciarFlujoOrigen = jest.fn();
  const limpiarTemporizadoresOrigen = jest.fn();
  const animarConfirmacionDestino = jest.fn();

  const hook = renderHook(() => {
    const [origenActual, setOrigen] = useState(origen);
    const [destinoActual, setDestino] = useState(destino);
    const [localidadEditando, setLocalidadEditando] = useState<'origen' | 'destino' | null>('origen');
    const [error, setError] = useState<string | null>('error anterior');
    const [sugerenciasOcultas, setSugerenciasOcultas] = useState(true);
    const [origenConfirmado, setOrigenConfirmado] = useState(true);
    const [destinoConfirmado, setDestinoConfirmado] = useState(true);
    const [secuenciaActiva, setSecuenciaActiva] = useState(true);
    const [usandoUbicacion, setUsandoUbicacion] = useState(true);

    const referencias = {
      origenSeleccionadoRef: useRef<LocalidadArgentina | null>(origen),
      destinoSeleccionadoRef: useRef<LocalidadArgentina | null>(destino),
      revisionOrigenRef: useRef(0),
      origenFueUbicacionActual: useRef(true),
      origenLimpiadoManualmente: useRef(false),
    };
    const [animaciones] = useState(() => ({
      progresoRellenoOrigen: new Animated.Value(0),
      progresoRellenoDestino: new Animated.Value(0),
      progresoConfirmacionOrigen: new Animated.Value(1),
      progresoConfirmacionDestino: new Animated.Value(1),
      progresoDestinoActivado: new Animated.Value(1),
    }));
    const [secuencia] = useState(() => ({
      secuenciaOrigenRef: { current: true },
      iniciarFlujoOrigen,
      limpiarTemporizadoresOrigen,
      completarRellenoOrigen: jest.fn(),
      animarConfirmacionDestino,
    }));

    const seleccionar = useSeleccionarLocalidadInicio({
      origen: origenActual,
      destino: destinoActual,
      referencias,
      animaciones,
      secuencia,
      registrarLocalidad,
      rechazarRutaDuplicada,
      limpiarRechazoRuta,
      setOrigen,
      setDestino,
      setLocalidadEditando,
      setErrorUbicacion: setError,
      setSugerenciasOcultas: setSugerenciasOcultas,
      setOrigenConfirmado,
      setDestinoConfirmado,
      setSecuenciaOrigenActiva: setSecuenciaActiva,
      setUsandoUbicacion,
    });

    return {
      seleccionar,
      origen: origenActual,
      destino: destinoActual,
      localidadEditando,
      error,
      sugerenciasOcultas,
      origenConfirmado,
      destinoConfirmado,
      secuenciaActiva,
      usandoUbicacion,
      referencias,
      animaciones,
      secuencia,
    };
  });

  return {
    ...hook,
    registrarLocalidad,
    rechazarRutaDuplicada,
    limpiarRechazoRuta,
    iniciarFlujoOrigen,
    limpiarTemporizadoresOrigen,
    animarConfirmacionDestino,
  };
}

describe('useSeleccionarLocalidadInicio', () => {
  it('actualiza referencias, reinicia el GPS y activa la secuencia al seleccionar origen', () => {
    const { result, registrarLocalidad, iniciarFlujoOrigen } = preparar();

    act(() => result.current.seleccionar('origen', bellVille));

    expect(result.current.origen).toEqual(bellVille);
    expect(result.current.referencias.origenSeleccionadoRef.current).toEqual(bellVille);
    expect(result.current.referencias.revisionOrigenRef.current).toBe(1);
    expect(result.current.referencias.origenFueUbicacionActual.current).toBe(false);
    expect(result.current.usandoUbicacion).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.sugerenciasOcultas).toBe(false);
    expect(registrarLocalidad).toHaveBeenCalledWith(bellVille);
    expect(iniciarFlujoOrigen).toHaveBeenCalledTimes(1);
  });

  it('rechaza una localidad igual al otro extremo sin cambiar la ruta', () => {
    const { result, registrarLocalidad, rechazarRutaDuplicada } = preparar(villaMaria, null);

    act(() => result.current.seleccionar('destino', {
      ...villaMaria,
      etiqueta: 'Villa Maria, Cordoba',
    }));

    expect(result.current.destino).toBeNull();
    expect(rechazarRutaDuplicada).toHaveBeenCalledTimes(1);
    expect(registrarLocalidad).not.toHaveBeenCalled();
  });

  it('limpia el origen e invalida cualquier respuesta GPS pendiente', () => {
    const { result, limpiarTemporizadoresOrigen } = preparar(villaMaria, bellVille);

    act(() => result.current.seleccionar('origen', null));

    expect(result.current.origen).toBeNull();
    expect(result.current.referencias.origenSeleccionadoRef.current).toBeNull();
    expect(result.current.referencias.revisionOrigenRef.current).toBe(1);
    expect(result.current.referencias.origenLimpiadoManualmente.current).toBe(true);
    expect(result.current.referencias.origenFueUbicacionActual.current).toBe(false);
    expect(result.current.usandoUbicacion).toBe(false);
    expect(result.current.secuenciaActiva).toBe(false);
    expect(result.current.secuencia.secuenciaOrigenRef.current).toBe(false);
    expect(limpiarTemporizadoresOrigen).toHaveBeenCalledTimes(1);
  });

  it('limpia el destino sin borrar la localidad elegida en Desde', () => {
    const { result } = preparar(villaMaria, bellVille);

    act(() => result.current.seleccionar('destino', null));

    expect(result.current.origen).toEqual(villaMaria);
    expect(result.current.destino).toBeNull();
    expect(result.current.referencias.origenSeleccionadoRef.current).toEqual(villaMaria);
    expect(result.current.referencias.destinoSeleccionadoRef.current).toBeNull();
    expect(result.current.destinoConfirmado).toBe(false);
  });

  it('selecciona el destino y cierra el selector sin alterar la revisión del origen', () => {
    const { result, animarConfirmacionDestino } = preparar(villaMaria, null);

    act(() => result.current.seleccionar('destino', bellVille));

    expect(result.current.destino).toEqual(bellVille);
    expect(result.current.referencias.destinoSeleccionadoRef.current).toEqual(bellVille);
    expect(result.current.referencias.revisionOrigenRef.current).toBe(0);
    expect(result.current.localidadEditando).toBeNull();
    expect(animarConfirmacionDestino).toHaveBeenCalledTimes(1);
  });
});
