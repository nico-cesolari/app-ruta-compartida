// Archivo: mobile/src/modules/mochileros/presentation/__tests__/useSeguimientoVisitaMochileros.test.ts
import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { AppState, type AppStateStatus } from 'react-native';
import type { MochilerosRepository } from '../../domain/Mochileros';
import { useSeguimientoVisitaMochileros } from '../useSeguimientoVisitaMochileros';

const obtenerPermisos = Location.getForegroundPermissionsAsync as unknown as jest.Mock;
const solicitarPermisos = Location.requestForegroundPermissionsAsync as unknown as jest.Mock;
const obtenerPosicion = Location.getCurrentPositionAsync as unknown as jest.Mock;

type ListenerAppState = (estado: AppStateStatus) => void;

let estadoAplicacion: AppStateStatus = 'active';
let listenerAppState: ListenerAppState | null = null;

function crearPermisoPreciso() {
  return {
    status: 'granted',
    granted: true,
    canAskAgain: true,
    ios: { accuracy: 'full' },
    android: { accuracy: 'fine' },
  };
}

function crearPosicion(accuracy = 10) {
  return {
    coords: {
      latitude: -32.4,
      longitude: -63.2,
      accuracy,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
    },
    timestamp: Date.now(),
  };
}

function crearEntorno() {
  const servicios = {
    obtenerEstado: jest.fn(),
    actualizarPerfil: jest.fn(),
    iniciarSeguimiento: jest.fn().mockResolvedValue({
      estado: 'en_progreso',
      segundos_requeridos: 300,
      segundos_transcurridos: 0,
      segundos_restantes: 300,
    }),
    registrarPulso: jest.fn(),
    cancelarSeguimiento: jest.fn().mockResolvedValue(undefined),
  };
  const preguntar = jest.fn().mockResolvedValue(true);
  const alertar = jest.fn();
  const alConfirmarVisita = jest.fn();

  const hook = renderHook(() => useSeguimientoVisitaMochileros({
    servicios: servicios as unknown as MochilerosRepository,
    preguntar: preguntar as never,
    alertar: alertar as never,
    alConfirmarVisita,
  }));

  return { ...hook, servicios, preguntar, alertar, alConfirmarVisita };
}

function cambiarEstadoAplicacion(estado: AppStateStatus) {
  estadoAplicacion = estado;
  listenerAppState?.(estado);
}

function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => {
    resolver = resolve;
  });
  return { promesa, resolver };
}

beforeEach(() => {
  jest.clearAllMocks();
  estadoAplicacion = 'active';
  listenerAppState = null;

  Object.defineProperty(AppState, 'currentState', {
    configurable: true,
    get: () => estadoAplicacion,
  });

  jest.spyOn(AppState, 'addEventListener').mockImplementation((_evento, listener) => {
    listenerAppState = listener as ListenerAppState;
    return { remove: jest.fn() };
  });

  obtenerPermisos.mockResolvedValue(crearPermisoPreciso());
  solicitarPermisos.mockResolvedValue(crearPermisoPreciso());
  obtenerPosicion.mockResolvedValue(crearPosicion());
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useSeguimientoVisitaMochileros', () => {
  it('no solicita ubicación cuando la persona no da su consentimiento', async () => {
    const entorno = crearEntorno();
    entorno.preguntar.mockResolvedValueOnce(false);

    await act(async () => {
      await entorno.result.current.iniciarSeguimiento('destino-1');
    });

    expect(obtenerPermisos).not.toHaveBeenCalled();
    expect(solicitarPermisos).not.toHaveBeenCalled();
    expect(obtenerPosicion).not.toHaveBeenCalled();
    expect(entorno.servicios.iniciarSeguimiento).not.toHaveBeenCalled();
  });

  it('exige permiso de ubicación precisa antes de iniciar la acreditación', async () => {
    obtenerPermisos.mockResolvedValueOnce({
      status: 'granted',
      granted: true,
      canAskAgain: true,
      ios: { accuracy: 'reduced' },
      android: { accuracy: 'coarse' },
    });
    const entorno = crearEntorno();

    await act(async () => {
      await entorno.result.current.iniciarSeguimiento('destino-1');
    });

    expect(obtenerPosicion).not.toHaveBeenCalled();
    expect(entorno.servicios.iniciarSeguimiento).not.toHaveBeenCalled();
    expect(entorno.alertar).toHaveBeenCalledWith(
      'No se pudo iniciar la acreditación',
      expect.stringContaining('Ubicación precisa'),
    );
  });

  it('rechaza una lectura GPS cuya precisión supera los 20 metros', async () => {
    obtenerPosicion.mockResolvedValueOnce(crearPosicion(21));
    const entorno = crearEntorno();

    await act(async () => {
      await entorno.result.current.iniciarSeguimiento('destino-1');
    });

    expect(entorno.servicios.iniciarSeguimiento).not.toHaveBeenCalled();
    expect(entorno.result.current.seguimiento).toBeNull();
    expect(entorno.alertar).toHaveBeenCalledWith(
      'No se pudo iniciar la acreditación',
      expect.stringContaining('20 metros o menos'),
    );
  });

  it('cancela al pasar a segundo plano y no reanuda al volver al primer plano', async () => {
    const entorno = crearEntorno();

    await act(async () => {
      await entorno.result.current.iniciarSeguimiento('destino-1');
    });

    expect(entorno.result.current.seguimiento?.destinoId).toBe('destino-1');
    expect(entorno.servicios.iniciarSeguimiento).toHaveBeenCalledTimes(1);

    await act(async () => {
      cambiarEstadoAplicacion('background');
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(entorno.servicios.cancelarSeguimiento).toHaveBeenCalledWith('destino-1');
      expect(entorno.result.current.seguimiento).toBeNull();
    });

    await act(async () => {
      cambiarEstadoAplicacion('active');
      await Promise.resolve();
    });

    expect(entorno.servicios.iniciarSeguimiento).toHaveBeenCalledTimes(1);
    expect(entorno.servicios.registrarPulso).not.toHaveBeenCalled();
  });

  it('no envía coordenadas si la app pasa a segundo plano mientras espera la lectura GPS', async () => {
    const lectura = diferida<ReturnType<typeof crearPosicion>>();
    obtenerPosicion.mockReturnValueOnce(lectura.promesa);
    const entorno = crearEntorno();
    let inicioPendiente!: Promise<void>;

    await act(async () => {
      inicioPendiente = entorno.result.current.iniciarSeguimiento('destino-1');
      await Promise.resolve();
    });

    await waitFor(() => expect(obtenerPosicion).toHaveBeenCalledTimes(1));

    await act(async () => {
      cambiarEstadoAplicacion('background');
      lectura.resolver(crearPosicion());
      await inicioPendiente;
    });

    expect(entorno.servicios.iniciarSeguimiento).not.toHaveBeenCalled();
    expect(entorno.result.current.seguimiento).toBeNull();
  });
});
