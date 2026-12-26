// Archivo: mobile/src/modules/mochileros/presentation/useSeguimientoVisitaMochileros.ts
/** Acredita una visita con GPS preciso únicamente mientras la app está activa. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Location from 'expo-location';
import type { MochilerosRepository, RespuestaSeguimiento, UbicacionMochilero } from '../domain/Mochileros';
import type { PreguntarAplicacion } from '../../../presentation/hooks/useDialogosAplicacion';

const INTERVALO_PULSOS_MS = 15_000;
const PRECISION_MAXIMA_METROS = 20;

export interface SeguimientoVisitaActivo {
  destinoId: string;
  respuesta: RespuestaSeguimiento;
}

interface Props {
  servicios: MochilerosRepository;
  preguntar: PreguntarAplicacion;
  alertar: (titulo: string, mensaje?: string) => void;
  alConfirmarVisita: () => void | Promise<void>;
}

function obtenerUbicacionPrecisa(posicion: Location.LocationObject): UbicacionMochilero {
  const precisionM = posicion.coords.accuracy;
  if (precisionM === null || !Number.isFinite(precisionM) || precisionM > PRECISION_MAXIMA_METROS) {
    throw new Error('Necesitamos una señal GPS precisa (20 metros o menos). Acercate a un espacio abierto e intentá de nuevo.');
  }
  return {
    latitud: posicion.coords.latitude,
    longitud: posicion.coords.longitude,
    precisionM,
  };
}

function mensajeError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'No pudimos verificar tu ubicación. Revisá la señal GPS e intentá de nuevo.';
}

/** No persiste coordenadas ni reanuda la sesión después de salir del primer plano. */
export function useSeguimientoVisitaMochileros({
  servicios,
  preguntar,
  alertar,
  alConfirmarVisita,
}: Props) {
  const [seguimiento, setSeguimiento] = useState<SeguimientoVisitaActivo | null>(null);
  const [iniciando, setIniciando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seguimientoRef = useRef<SeguimientoVisitaActivo | null>(null);
  const intervaloRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pulsoEnCursoRef = useRef(false);
  const inicioEnCursoRef = useRef(false);
  const montadoRef = useRef(false);
  const cicloPrimerPlanoRef = useRef(0);

  const limpiarIntervalo = useCallback(() => {
    if (intervaloRef.current !== null) clearInterval(intervaloRef.current);
    intervaloRef.current = null;
  }, []);

  const cancelarSeguimiento = useCallback(async () => {
    cicloPrimerPlanoRef.current += 1;
    limpiarIntervalo();
    const actual = seguimientoRef.current;
    seguimientoRef.current = null;
    if (montadoRef.current) setSeguimiento(null);
    if (!actual) return;

    try {
      await servicios.cancelarSeguimiento(actual.destinoId);
    } catch {
      // Sin pulsos posteriores, el servidor deja expirar la sesión y no acredita la visita.
    }
  }, [limpiarIntervalo, servicios]);

  const registrarPulso = useCallback(async (destinoId: string, ciclo: number) => {
    if (
      AppState.currentState !== 'active'
      || cicloPrimerPlanoRef.current !== ciclo
      || pulsoEnCursoRef.current
    ) return;

    pulsoEnCursoRef.current = true;
    try {
      const posicion = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        mayShowUserSettingsDialog: true,
      });
      if (AppState.currentState !== 'active' || cicloPrimerPlanoRef.current !== ciclo) return;

      const respuesta = await servicios.registrarPulso(
        destinoId,
        obtenerUbicacionPrecisa(posicion),
      );
      if (AppState.currentState !== 'active' || cicloPrimerPlanoRef.current !== ciclo) return;

      if (respuesta.estado === 'visitado') {
        limpiarIntervalo();
        seguimientoRef.current = null;
        if (montadoRef.current) setSeguimiento(null);
        void Promise.resolve(alConfirmarVisita()).catch(() => undefined);
        alertar('Visita confirmada', 'El destino quedó acreditado en tu perfil Mochilero/a.');
        return;
      }

      const actualizado = { destinoId, respuesta };
      seguimientoRef.current = actualizado;
      if (montadoRef.current) setSeguimiento(actualizado);
    } catch (errorPulso) {
      if (montadoRef.current && AppState.currentState === 'active') {
        setError(mensajeError(errorPulso));
      }
      await cancelarSeguimiento();
    } finally {
      pulsoEnCursoRef.current = false;
    }
  }, [alConfirmarVisita, alertar, cancelarSeguimiento, limpiarIntervalo, servicios]);

  const iniciarSeguimiento = useCallback(async (destinoId: string) => {
    if (inicioEnCursoRef.current || seguimientoRef.current) return;
    inicioEnCursoRef.current = true;
    const ciclo = cicloPrimerPlanoRef.current;
    const sigueEnPrimerPlano = () =>
      AppState.currentState === 'active' && cicloPrimerPlanoRef.current === ciclo;

    if (montadoRef.current) {
      setIniciando(true);
      setError(null);
    }

    try {
      const consentimiento = await preguntar(
        'Acreditar este destino',
        'Vamos a verificar tu ubicación precisa durante cinco minutos. El GPS funciona solo mientras esta pantalla está abierta y la app permanece en uso. Si minimizás o cerrás la app, el seguimiento se cancela y la visita no se acredita.',
        'Continuar',
        'Ahora no',
      );
      if (!consentimiento || !sigueEnPrimerPlano()) return;

      const permisoActual = await Location.getForegroundPermissionsAsync();
      const permiso = permisoActual.granted
        ? permisoActual
        : await Location.requestForegroundPermissionsAsync();
      if (!sigueEnPrimerPlano()) return;
      if (!permiso.granted) {
        throw new Error('Necesitás permitir la ubicación mientras usás la app para acreditar una visita.');
      }

      const ubicacionPrecisa = Platform.OS === 'ios'
        ? permiso.ios?.accuracy === 'full'
        : Platform.OS === 'android'
          ? permiso.android?.accuracy === 'fine'
          : false;
      if (!ubicacionPrecisa) {
        throw new Error('Activá la opción Ubicación precisa en los ajustes del teléfono para acreditar este destino.');
      }

      const posicion = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        mayShowUserSettingsDialog: true,
      });
      if (!sigueEnPrimerPlano()) return;

      const respuesta = await servicios.iniciarSeguimiento(
        destinoId,
        obtenerUbicacionPrecisa(posicion),
      );
      if (!sigueEnPrimerPlano()) {
        if (respuesta.estado === 'en_progreso') {
          await servicios.cancelarSeguimiento(destinoId).catch(() => undefined);
        }
        return;
      }

      if (respuesta.estado === 'visitado') {
        void Promise.resolve(alConfirmarVisita()).catch(() => undefined);
        alertar('Visita confirmada', 'Este destino ya figura como visitado en tu perfil.');
        return;
      }

      const nuevoSeguimiento = { destinoId, respuesta };
      seguimientoRef.current = nuevoSeguimiento;
      if (montadoRef.current) setSeguimiento(nuevoSeguimiento);
      intervaloRef.current = setInterval(
        () => { void registrarPulso(destinoId, ciclo); },
        INTERVALO_PULSOS_MS,
      );
    } catch (errorInicio) {
      if (montadoRef.current && sigueEnPrimerPlano()) {
        const mensaje = mensajeError(errorInicio);
        setError(mensaje);
        alertar('No se pudo iniciar la acreditación', mensaje);
      }
    } finally {
      inicioEnCursoRef.current = false;
      if (montadoRef.current) setIniciando(false);
    }
  }, [alConfirmarVisita, alertar, preguntar, registrarPulso, servicios]);

  useEffect(() => {
    montadoRef.current = true;
    const suscripcion = AppState.addEventListener('change', estado => {
      if (estado === 'active') return;
      cicloPrimerPlanoRef.current += 1;
      void cancelarSeguimiento();
    });

    return () => {
      montadoRef.current = false;
      cicloPrimerPlanoRef.current += 1;
      suscripcion.remove();
      limpiarIntervalo();
      const actual = seguimientoRef.current;
      seguimientoRef.current = null;
      if (actual) void servicios.cancelarSeguimiento(actual.destinoId).catch(() => undefined);
    };
  }, [cancelarSeguimiento, limpiarIntervalo, servicios]);

  return {
    seguimiento,
    iniciando,
    error,
    iniciarSeguimiento,
    cancelarSeguimiento,
  };
}
