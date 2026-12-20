// Archivo: mobile/src/modules/reservas/data/ReservasEndpoints.ts
import type { AuthorizedApi } from '../../../data/datasources/AuthorizedApi';
import type * as DTO from './dto/ReservasDtos';

/** Valida las claves usadas por los filtros y la cronología de reservas. */
function filtrarSolicitudes(
  solicitudes: readonly (DTO.SolicitudDto | null | undefined)[] | null | undefined,
): DTO.SolicitudDto[] {
  if (!Array.isArray(solicitudes)) return [];
  return solicitudes.filter((solicitud): solicitud is DTO.SolicitudDto => Boolean(
    solicitud
    && typeof solicitud === 'object'
    && typeof solicitud.id === 'string'
    && typeof solicitud.viaje_id === 'string'
    && typeof solicitud.estado === 'string',
  ));
}

/** Agrupa las operaciones HTTP que pertenecen al ciclo de vida de una reserva. */
export function crearReservasEndpoints(api: AuthorizedApi) {
  return {
    async obtenerPasajerosGuardados(): Promise<DTO.PasajeroGuardadoDto[]> {
      const respuesta = await api.get<{ pasajeros: DTO.PasajeroGuardadoDto[] }>('/me/pasajeros-guardados');
      return respuesta.pasajeros;
    },

    guardarPasajero(pasajero: DTO.PasajeroReservaDto): Promise<DTO.PasajeroGuardadoDto> {
      return api.post<DTO.PasajeroGuardadoDto>('/me/pasajeros-guardados', pasajero);
    },

    eliminarPasajeroGuardado(id: string): Promise<{ ok: boolean }> {
      return api.delete(`/me/pasajeros-guardados/${encodeURIComponent(id)}`);
    },

    async solicitarReserva(
      viajeId: string,
      cantidadAsientos: number,
      metodoPago?: string,
      asientosIds?: string[],
      pasajeros?: DTO.PasajeroReservaDto[],
      acompanantes?: {
        viaja_con_mascota: boolean;
        cantidad_mascotas: number;
        detalle_mascotas: string;
        viaja_con_bebe: boolean;
        cantidad_bebes: number;
        detalle_bebes: string;
        confirmo_condiciones_bebe: boolean;
      },
      claveIdempotencia?: string,
      motivoViaje?: string,
      detalleMotivoViaje?: string,
    ): Promise<DTO.SolicitudDto> {
      return api.post<DTO.SolicitudDto>(
        `/viajes/${encodeURIComponent(viajeId)}/solicitudes`,
        {
          cantidad_asientos: cantidadAsientos,
          ...(motivoViaje ? { motivo_viaje: motivoViaje } : {}),
          ...(detalleMotivoViaje ? { detalle_motivo_viaje: detalleMotivoViaje } : {}),          ...(metodoPago ? { metodo_pago: metodoPago } : {}),
          ...(asientosIds ? { asientos_ids: asientosIds } : {}),
          ...(pasajeros ? { pasajeros } : {}),
          ...(acompanantes ?? {
            viaja_con_mascota: false,
            cantidad_mascotas: 0,
            detalle_mascotas: '',
            viaja_con_bebe: false,
            cantidad_bebes: 0,
            detalle_bebes: '',
            confirmo_condiciones_bebe: false,
          }),
        },
        claveIdempotencia ? { headers: { 'Idempotency-Key': claveIdempotencia } } : undefined,
      );
    },

    async modificarSolicitud(
      solicitudId: string,
      cantidadAsientos: number,
      metodoPago: 'efectivo' | 'transferencia' | 'mercadopago',
      asientosIds: string[],
    ): Promise<DTO.SolicitudDto> {
      return api.put<DTO.SolicitudDto>(`/solicitudes/${encodeURIComponent(solicitudId)}`, {
        cantidad_asientos: cantidadAsientos,
        metodo_pago: metodoPago,
        asientos_ids: asientosIds,
      });
    },

    async obtenerSolicitudes(viajeId: string): Promise<DTO.SolicitudDto[]> {
      const respuesta = await api.get<{ solicitudes: DTO.SolicitudDto[] }>(
        `/viajes/${encodeURIComponent(viajeId)}/solicitudes`,
      );
      return filtrarSolicitudes(respuesta.solicitudes);
    },

    async obtenerMisSolicitudes(): Promise<DTO.SolicitudDto[]> {
      const respuesta = await api.get<{ solicitudes: DTO.SolicitudDto[] }>('/mis-solicitudes');
      return filtrarSolicitudes(respuesta.solicitudes);
    },

    async obtenerSolicitudesRecibidas(): Promise<DTO.SolicitudDto[]> {
      const respuesta = await api.get<{ solicitudes: DTO.SolicitudDto[] }>('/solicitudes/recibidas');
      return filtrarSolicitudes(respuesta.solicitudes);
    },

    obtenerContextoSolicitud(solicitudId: string): Promise<{ viaje_id: string }> {
      return api.get<{ viaje_id: string }>(
        `/solicitudes/${encodeURIComponent(solicitudId)}/contexto`,
      );
    },

    decidirSolicitudes(ids: string[], accion: DTO.AccionSolicitud): Promise<DTO.ResultadoDecision> {
      return api.post<DTO.ResultadoDecision>('/solicitudes/decision-masiva', {
        solicitud_ids: ids,
        accion,
      });
    },

    async decidirSolicitudIndividual(
      solicitudId: string,
      body: DTO.DecisionSolicitudConductorDto,
    ): Promise<DTO.ResultadoDecisionIndividualDto> {
      return api.post<DTO.ResultadoDecisionIndividualDto>(
        `/solicitudes/${encodeURIComponent(solicitudId)}/decision`,
        body,
      );
    },

    async proponerCantidadParcial(
      solicitudId: string,
      cantidadAsientos: number,
    ): Promise<DTO.ResultadoPropuestaParcialDto> {
      return api.post<DTO.ResultadoPropuestaParcialDto>(
        `/solicitudes/${encodeURIComponent(solicitudId)}/propuesta-parcial`,
        { cantidad_asientos: cantidadAsientos },
      );
    },

    async responderPropuesta(
      solicitudId: string,
      body: DTO.RespuestaPropuestaParcialBodyDto,
    ): Promise<DTO.ResultadoPropuestaParcialDto> {
      return api.post<DTO.ResultadoPropuestaParcialDto>(
        `/solicitudes/${encodeURIComponent(solicitudId)}/responder-propuesta`,
        {
          accion: body.accion,
          pasajeros_indices: body.pasajeros_indices ?? [],
        },
      );
    },

    guardarPuntoEncuentro(
      solicitudId: string,
      puntoEncuentro: string,
      coordenadas?: { latitud: number; longitud: number },
    ): Promise<{
      ok: boolean;
      punto_encuentro: string;
      punto_encuentro_actualizado: string;
      punto_encuentro_latitud?: number | null;
      punto_encuentro_longitud?: number | null;
      aviso_cercania_disponible?: boolean;
    }> {
      return api.put(
        `/solicitudes/${encodeURIComponent(solicitudId)}/punto-encuentro`,
        {
          punto_encuentro: puntoEncuentro,
          ...(coordenadas ? coordenadas : {}),
        },
      );
    },

    async guardarEncuentrosPasajeros(
      solicitudId: string,
      encuentros: DTO.EncuentroPasajeroBodyDto[],
    ): Promise<DTO.ResultadoEncuentrosPasajerosDto> {
      return api.put<DTO.ResultadoEncuentrosPasajerosDto>(
        `/solicitudes/${encodeURIComponent(solicitudId)}/encuentros`,
        { encuentros },
      );
    },

    cancelarSolicitud(id: string): Promise<{ ok: boolean; estado: string }> {
      return api.post<{ ok: boolean; estado: string }>(
        `/solicitudes/${encodeURIComponent(id)}/cancelar`,
      );
    },

    async cancelarSolicitudConductor(
      solicitudId: string,
      motivo = '',
    ): Promise<DTO.ResultadoCancelacionConductorDto> {
      return api.post<DTO.ResultadoCancelacionConductorDto>(
        `/solicitudes/${encodeURIComponent(solicitudId)}/cancelar-conductor`,
        { motivo },
      );
    },
  };
}

export type OperacionesReservas = ReturnType<typeof crearReservasEndpoints>;
