
// Archivo: mobile/src/modules/reservas/presentation/hooks/useGestionSolicitudesConductor.ts

import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type {
  DecisionSolicitudConductorDto,
  EncuentroPasajeroBodyDto,
  ResultadoPropuestaParcialDto,
  SolicitudDto,
} from '../..';
import type { ServiciosReservasPantalla } from '../ServiciosReservasPantalla';

type SolicitudConResumen = SolicitudDto & {
  viajeResumen: string;
};

interface Opciones {
  solicitudes: readonly SolicitudConResumen[];
  actualizarSolicitudes: Dispatch<SetStateAction<SolicitudConResumen[]>>;
  servicios: Pick<
    ServiciosReservasPantalla,
    | 'decidirSolicitudIndividual'
    | 'proponerCantidadParcial'
    | 'guardarEncuentrosPasajeros'
    | 'cancelarSolicitudConductor'
    | 'invalidarCache'
  >;
  recargar: () => Promise<unknown>;
}

interface ResultadoAccion {
  ok: boolean;
  error?: string;
  viajeSinLugares?: boolean;
}

const HORARIO_VALIDO = /^([01]\d|2[0-3]):[0-5]\d$/;

function cantidadPasajeros(solicitud: SolicitudDto): number {
  return solicitud.pasajeros?.length || 1;
}

function validarEncuentros(
  solicitud: SolicitudDto,
  encuentros: EncuentroPasajeroBodyDto[],
): string | null {
  const cantidad = cantidadPasajeros(solicitud);

  if (encuentros.length !== cantidad) {
    return 'Completá el encuentro de cada pasajero antes de aceptar.';
  }

  const indices = new Set<number>();

  for (const encuentro of encuentros) {
    if (indices.has(encuentro.pasajero_indice)) {
      return 'Hay pasajeros con encuentros duplicados.';
    }

    indices.add(encuentro.pasajero_indice);

    if (
      !Number.isInteger(encuentro.pasajero_indice)
      || encuentro.pasajero_indice < 0
      || encuentro.pasajero_indice >= cantidad
    ) {
      return 'Uno de los pasajeros tiene un encuentro inválido.';
    }

    if (encuentro.punto_encuentro.trim().length < 2) {
      return 'Indicá el punto de encuentro de cada pasajero.';
    }

    if (!HORARIO_VALIDO.test(encuentro.hora_encuentro)) {
      return 'Ingresá un horario válido para cada pasajero.';
    }
  }

  return null;
}

export function useGestionSolicitudesConductor({
  solicitudes,
  actualizarSolicitudes,
  servicios,
  recargar,
}: Opciones) {
  const [procesandoIds, setProcesandoIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const bloqueosRef = useRef(new Set<string>());

  const actualizarEstadoLocal = useCallback((
    solicitudId: string,
    estado: SolicitudDto['estado'],
  ) => {
    actualizarSolicitudes(actuales =>
      actuales.map(solicitud =>
        solicitud.id === solicitudId
          ? { ...solicitud, estado }
          : solicitud,
      ),
    );
  }, [actualizarSolicitudes]);

  const actualizarEncuentrosLocal = useCallback((
    solicitudId: string,
    encuentros: Awaited<
      ReturnType<ServiciosReservasPantalla['guardarEncuentrosPasajeros']>
    >['encuentros'],
  ) => {
    actualizarSolicitudes(actuales =>
      actuales.map(solicitud =>
        solicitud.id === solicitudId
          ? { ...solicitud, encuentros }
          : solicitud,
      ),
    );
  }, [actualizarSolicitudes]);

  const ejecutar = useCallback(async (
    solicitudId: string,
    operacion: () => Promise<void>,
    alCompletar: () => void,
  ): Promise<ResultadoAccion> => {
    if (bloqueosRef.current.has(solicitudId)) {
      return { ok: false, error: 'Esta solicitud ya se está procesando.' };
    }

    bloqueosRef.current.add(solicitudId);
    setProcesandoIds(actuales => new Set([...actuales, solicitudId]));
    setErrorAccion(null);

    try {
      await operacion();
      alCompletar();

      servicios.invalidarCache();

      // La decisión ya quedó guardada. Un fallo de recarga no debe
      // presentarse como si la operación del conductor hubiese fallado.
      try {
        await recargar();
      } catch {
        // El estado local ya refleja la operación confirmada.
      }

      return { ok: true };
    } catch (error) {
      const mensaje = error instanceof Error
        ? error.message
        : 'No se pudo completar la operación. Intentá nuevamente.';
      const viajeSinLugares = /ya no acepta reservas|no (?:quedan|hay) (?:más )?(?:asientos|lugares)|sin (?:más )?(?:asientos|lugares)|(?:asientos|lugares) no disponibles/i.test(mensaje);

      if (viajeSinLugares) {
        servicios.invalidarCache();
        try {
          await recargar();
        } catch {
          // Se conserva la respuesta del servidor; el refresco puede reintentarse.
        }
        setErrorAccion(null);
        return { ok: false, viajeSinLugares: true };
      }

      setErrorAccion(mensaje);
      return { ok: false, error: mensaje };
    } finally {
      bloqueosRef.current.delete(solicitudId);
      setProcesandoIds(actuales => {
        const siguientes = new Set(actuales);
        siguientes.delete(solicitudId);
        return siguientes;
      });
    }
  }, [recargar, servicios]);

  const aceptarDesdeLista = useCallback(async (
    solicitud: SolicitudDto,
    encuentros: EncuentroPasajeroBodyDto[],
  ): Promise<ResultadoAccion> => {
    if (solicitud.estado !== 'pendiente') {
      return { ok: false, error: 'Esta solicitud ya no está pendiente.' };
    }

    const errorValidacion = validarEncuentros(solicitud, encuentros);

    if (errorValidacion) {
      setErrorAccion(errorValidacion);
      return { ok: false, error: errorValidacion };
    }

    return ejecutar(
      solicitud.id,
      async () => {
        const resultado = await servicios.decidirSolicitudIndividual(
          solicitud.id,
          {
            accion: 'aceptar',
            encuentros,
          },
        );

        if (!resultado.ok) {
          throw new Error(resultado.motivo || 'No se pudo aceptar la solicitud.');
        }
      },
      () => actualizarEstadoLocal(solicitud.id, 'aceptada'),
    );
  }, [actualizarEstadoLocal, ejecutar, servicios]);

  const aceptarDesdeDetalle = useCallback(async (
    solicitud: SolicitudDto,
    encuentros: EncuentroPasajeroBodyDto[],
  ): Promise<ResultadoAccion> => {
    if (solicitud.estado !== 'pendiente') {
      return { ok: false, error: 'Esta solicitud ya no está pendiente.' };
    }

    if ((solicitud.asientos_ids?.length ?? 0) !== solicitud.cantidad_asientos) {
      const mensaje = 'La asignación de asientos está incompleta. Revisá la reserva.';
      setErrorAccion(mensaje);
      return { ok: false, error: mensaje };
    }

    const errorValidacion = validarEncuentros(solicitud, encuentros);

    if (errorValidacion) {
      setErrorAccion(errorValidacion);
      return { ok: false, error: errorValidacion };
    }

    return ejecutar(
      solicitud.id,
      async () => {
        const resultado = await servicios.decidirSolicitudIndividual(
          solicitud.id,
          {
            accion: 'aceptar',
            encuentros,
          },
        );

        if (!resultado.ok) {
          throw new Error(resultado.motivo || 'No se pudo aceptar la solicitud.');
        }
      },
      () => actualizarEstadoLocal(solicitud.id, 'aceptada'),
    );
  }, [actualizarEstadoLocal, ejecutar, servicios]);

  const rechazar = useCallback(async (
    solicitud: SolicitudDto,
    motivo = '',
  ): Promise<ResultadoAccion> => {
    if (solicitud.estado !== 'pendiente') {
      return { ok: false, error: 'Esta solicitud ya no está pendiente.' };
    }

    return ejecutar(
      solicitud.id,
      async () => {
        const resultado = await servicios.decidirSolicitudIndividual(
          solicitud.id,
          {
            accion: 'rechazar',
            ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
          },
        );

        if (!resultado.ok) {
          throw new Error(resultado.motivo || 'No se pudo rechazar la solicitud.');
        }
      },
      () => actualizarEstadoLocal(solicitud.id, 'rechazada'),
    );
  }, [actualizarEstadoLocal, ejecutar, servicios]);

  const proponerParcial = useCallback(async (
    solicitud: SolicitudDto,
    cantidadAsientos: number,
  ): Promise<ResultadoAccion> => {
    if (solicitud.estado !== 'pendiente') {
      return { ok: false, error: 'Esta solicitud ya no está pendiente.' };
    }

    if (solicitud.propuesta_cantidad_asientos != null) {
      return { ok: false, error: 'Esta solicitud ya tiene una propuesta pendiente.' };
    }

    if (
      !Number.isInteger(cantidadAsientos)
      || cantidadAsientos < 1
      || cantidadAsientos >= solicitud.cantidad_asientos
    ) {
      return {
        ok: false,
        error: 'La cantidad ofrecida debe ser menor que la solicitada y mayor que cero.',
      };
    }

    const respuesta: { valor: ResultadoPropuestaParcialDto | null } = {
      valor: null,
    };

    return ejecutar(
      solicitud.id,
      async () => {
        const resultado = await servicios.proponerCantidadParcial(
          solicitud.id,
          cantidadAsientos,
        );

        if (!resultado.ok) {
          throw new Error(
            resultado.motivo || 'No se pudo enviar la propuesta parcial.',
          );
        }

        respuesta.valor = resultado;
      },
      () => {
        const guardada = respuesta.valor;
        if (!guardada) return;

        actualizarSolicitudes(actuales =>
          actuales.map(item =>
            item.id === solicitud.id
              ? {
                  ...item,
                  propuesta_cantidad_asientos:
                    guardada.propuesta_cantidad_asientos ?? cantidadAsientos,
                  propuesta_asientos_ids:
                    guardada.propuesta_asientos_ids ?? [],
                  propuesta_vencimiento:
                    guardada.propuesta_vencimiento ?? null,
                }
              : item,
          ),
        );
      },
    );
  }, [actualizarSolicitudes, ejecutar, servicios]);

  const guardarEncuentros = useCallback(async (
    solicitud: SolicitudDto,
    encuentros: EncuentroPasajeroBodyDto[],
  ): Promise<ResultadoAccion> => {
    if (solicitud.estado !== 'aceptada') {
      return { ok: false, error: 'Solo podés editar encuentros de reservas confirmadas.' };
    }

    if (encuentros.length === 0) {
      return { ok: false, error: 'No hay encuentros para guardar.' };
    }

    const indices = new Set<number>();

    for (const encuentro of encuentros) {
      if (indices.has(encuentro.pasajero_indice)) {
        return { ok: false, error: 'Hay encuentros duplicados.' };
      }

      indices.add(encuentro.pasajero_indice);

      if (encuentro.punto_encuentro.trim().length < 2) {
        return { ok: false, error: 'El punto de encuentro debe tener al menos dos caracteres.' };
      }

      if (!HORARIO_VALIDO.test(encuentro.hora_encuentro)) {
        return { ok: false, error: 'Ingresá un horario válido para cada pasajero.' };
      }
    }

    return ejecutar(
      solicitud.id,
      async () => {
        const resultado = await servicios.guardarEncuentrosPasajeros(
          solicitud.id,
          encuentros,
        );

        if (!resultado.ok) {
          throw new Error('No se pudieron guardar los encuentros.');
        }

        actualizarEncuentrosLocal(solicitud.id, resultado.encuentros);
      },
      () => undefined,
    );
  }, [actualizarEncuentrosLocal, ejecutar, servicios]);

  const cancelar = useCallback(async (
    solicitud: SolicitudDto,
    motivo = '',
  ): Promise<ResultadoAccion> => {
    if (solicitud.estado !== 'aceptada') {
      return { ok: false, error: 'Solo podés cancelar reservas confirmadas.' };
    }

    return ejecutar(
      solicitud.id,
      async () => {
        const resultado = await servicios.cancelarSolicitudConductor(
          solicitud.id,
          motivo,
        );

        if (!resultado.ok) {
          throw new Error('No se pudo cancelar la reserva.');
        }
      },
      () => actualizarEstadoLocal(solicitud.id, 'cancelada'),
    );
  }, [actualizarEstadoLocal, ejecutar, servicios]);

  const obtenerSolicitud = useCallback(
    (solicitudId: string) =>
      solicitudes.find(solicitud => solicitud.id === solicitudId) ?? null,
    [solicitudes],
  );

  const limpiarError = useCallback(() => setErrorAccion(null), []);

  return {
    procesandoIds,
    errorAccion,
    limpiarError,
    obtenerSolicitud,
    aceptarDesdeLista,
    aceptarDesdeDetalle,
    proponerParcial,
    rechazar,
    guardarEncuentros,
    cancelar,
  };
}
