// Archivo: mobile/src/presentation/hooks/useParadasSeguimientoViaje.ts
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import * as Haptics from 'expo-haptics';
import type {
  ParadaViajeDto,
  ViajesApi,
} from '../../data/datasources/ViajesApi';
import { useControlConsultaAsync } from './useControlConsultaAsync';

type ServiciosParadas = Pick<
  ViajesApi,
  | 'obtenerParadasViaje'
  | 'agregarParadaViaje'
  | 'actualizarEstadoParada'
  | 'eliminarParadaViaje'
>;

interface Props {
  viajeId: string;
  servicios: ServiciosParadas;
  alertar: (
    titulo: string,
    mensaje?: string,
    botones?: {
      text?: string;
      style?: 'default' | 'cancel' | 'destructive';
      onPress?: () => void;
    }[],
  ) => void;
}

interface EstadoParadas {
  viajeId: string;
  elementos: ParadaViajeDto[];
}

interface BorradorParada {
  viajeId: string;
  valor: string;
}

/** Encapsula las paradas y evita mezclar datos u operaciones entre distintos viajes. */
export function useParadasSeguimientoViaje({
  viajeId,
  servicios,
  alertar,
}: Props) {
  const [estadoParadas, setEstadoParadas] = useState<EstadoParadas>({
    viajeId,
    elementos: [],
  });
  const [borrador, setBorrador] = useState<BorradorParada>({ viajeId, valor: '' });
  const [viajesGuardando, setViajesGuardando] = useState<string[]>([]);
  const operacionesEnCursoRef = useRef(new Set<string>());
  const viajeIdActualRef = useRef(viajeId);
  const { montadaRef } = useControlConsultaAsync();

  useLayoutEffect(() => {
    viajeIdActualRef.current = viajeId;
  }, [viajeId]);

  const paradas = estadoParadas.viajeId === viajeId
    ? estadoParadas.elementos
    : [];
  const nuevaParada = borrador.viajeId === viajeId ? borrador.valor : '';
  const guardandoParada = viajesGuardando.includes(viajeId);

  const setParadas = useCallback<Dispatch<SetStateAction<ParadaViajeDto[]>>>(
    actualizacion => {
      if (!montadaRef.current || viajeIdActualRef.current !== viajeId) return;
      setEstadoParadas(actual => {
        if (!montadaRef.current || viajeIdActualRef.current !== viajeId) return actual;
        const anteriores = actual.viajeId === viajeId ? actual.elementos : [];
        const siguientes = typeof actualizacion === 'function'
          ? actualizacion(anteriores)
          : actualizacion;
        return { viajeId, elementos: siguientes };
      });
    },
    [montadaRef, viajeId],
  );

  const setNuevaParada = useCallback<Dispatch<SetStateAction<string>>>(
    actualizacion => {
      if (!montadaRef.current || viajeIdActualRef.current !== viajeId) return;
      setBorrador(actual => {
        const valorAnterior = actual.viajeId === viajeId ? actual.valor : '';
        const siguiente = typeof actualizacion === 'function'
          ? actualizacion(valorAnterior)
          : actualizacion;
        return { viajeId, valor: siguiente };
      });
    },
    [montadaRef, viajeId],
  );

  const iniciarOperacion = useCallback((id: string) => {
    if (
      !montadaRef.current
      || viajeIdActualRef.current !== id
      || operacionesEnCursoRef.current.has(id)
    ) return false;

    operacionesEnCursoRef.current.add(id);
    setViajesGuardando(actuales => (
      actuales.includes(id) ? actuales : [...actuales, id]
    ));
    return true;
  }, [montadaRef]);

  const finalizarOperacion = useCallback((id: string) => {
    operacionesEnCursoRef.current.delete(id);
    if (montadaRef.current) {
      setViajesGuardando(actuales => actuales.filter(actual => actual !== id));
    }
  }, [montadaRef]);

  const cargarParadas = useCallback(async () => (
    servicios.obtenerParadasViaje(viajeId)
  ), [servicios, viajeId]);

  const agregarParada = useCallback(async () => {
    const idOperacion = viajeId;
    const nombre = nuevaParada.trim().replace(/\s+/g, ' ');
    const claveNombre = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR');
    if (nombre.length < 2) {
      alertar('Parada incompleta', 'Ingresá un nombre de al menos 2 caracteres.');
      return;
    }
    if (nombre.length > 80) {
      alertar('Nombre demasiado largo', 'La parada puede tener hasta 80 caracteres.');
      return;
    }
    if (paradas.length >= 20) {
      alertar('Límite de paradas', 'Un recorrido puede tener hasta 20 paradas.');
      return;
    }
    if (paradas.some(parada => parada.nombre.trim().replace(/\s+/g, ' ')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('es-AR') === claveNombre)) {
      alertar('Parada repetida', 'Esa parada ya forma parte del recorrido.');
      return;
    }
    if (!iniciarOperacion(idOperacion)) return;

    try {
      const parada = await servicios.agregarParadaViaje(idOperacion, { nombre });
      if (!montadaRef.current || viajeIdActualRef.current !== idOperacion) return;
      setParadas(actuales => [
        ...actuales.filter(actual => actual.id !== parada.id),
        parada,
      ].sort((a, b) => a.orden - b.orden));
      setNuevaParada('');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        .catch(() => undefined);
    } catch (error) {
      if (montadaRef.current && viajeIdActualRef.current === idOperacion) {
        alertar(
          'No se pudo agregar la parada',
          error instanceof Error ? error.message : 'Intentá de nuevo.',
        );
      }
    } finally {
      finalizarOperacion(idOperacion);
    }
  }, [
    alertar,
    finalizarOperacion,
    iniciarOperacion,
    montadaRef,
    nuevaParada,
    paradas,
    servicios,
    setNuevaParada,
    setParadas,
    viajeId,
  ]);

  const actualizarParada = useCallback(async (parada: ParadaViajeDto) => {
    const idOperacion = viajeId;
    if (!iniciarOperacion(idOperacion)) return;

    try {
      const estado = parada.estado === 'completada' ? 'pendiente' : 'completada';
      const actualizada = await servicios.actualizarEstadoParada(
        idOperacion,
        parada.id,
        estado,
      );
      if (!montadaRef.current || viajeIdActualRef.current !== idOperacion) return;
      setParadas(actuales => actuales.map(actual => (
        actual.id === actualizada.id ? actualizada : actual
      )));
    } catch (error) {
      if (montadaRef.current && viajeIdActualRef.current === idOperacion) {
        alertar(
          'No se pudo actualizar la parada',
          error instanceof Error ? error.message : 'Intentá de nuevo.',
        );
      }
    } finally {
      finalizarOperacion(idOperacion);
    }
  }, [alertar, finalizarOperacion, iniciarOperacion, montadaRef, servicios, setParadas, viajeId]);

  const quitarParada = useCallback((parada: ParadaViajeDto) => {
    const idOperacion = viajeId;
    if (!montadaRef.current || viajeIdActualRef.current !== idOperacion) return;

    alertar('Eliminar parada', `¿Querés quitar “${parada.nombre}” de este recorrido?`, [
      { text: 'Conservar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          if (!iniciarOperacion(idOperacion)) return;
          void (async () => {
            try {
              await servicios.eliminarParadaViaje(idOperacion, parada.id);
              if (!montadaRef.current || viajeIdActualRef.current !== idOperacion) return;
              setParadas(actuales => actuales
                .filter(actual => actual.id !== parada.id)
                .map((actual, indice) => ({ ...actual, orden: indice + 1 })));
            } catch (error) {
              if (montadaRef.current && viajeIdActualRef.current === idOperacion) {
                alertar(
                  'No se pudo eliminar',
                  error instanceof Error ? error.message : 'Intentá de nuevo.',
                );
              }
            } finally {
              finalizarOperacion(idOperacion);
            }
          })();
        },
      },
    ]);
  }, [alertar, finalizarOperacion, iniciarOperacion, montadaRef, servicios, setParadas, viajeId]);

  return {
    paradas,
    setParadas,
    nuevaParada,
    setNuevaParada,
    guardandoParada,
    cargarParadas,
    agregarParada,
    actualizarParada,
    quitarParada,
  };
}
