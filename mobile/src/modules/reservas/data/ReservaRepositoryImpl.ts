// Archivo: mobile/src/modules/reservas/data/ReservaRepositoryImpl.ts
/** Convierte las respuestas HTTP de reservas a contratos estables del dominio. */
import type { ReservaRepository } from '../domain/ReservaRepository';
import type {
  DatosModificarSolicitudReserva,
  PasajeroReserva,
  PasajeroGuardadoReserva,
  ResultadoCancelacionReserva,
  ResultadoDecisionReserva,
  ResultadoPuntoEncuentroReserva,
  CoordenadasPuntoEncuentro,
  SolicitudReservaDatos,
  SolicitudCreada,
} from '../domain/SolicitudReserva';
import type { OperacionesReservas } from './ReservasEndpoints';

export class ReservaRepositoryImpl implements ReservaRepository {
  constructor(private readonly endpoints: OperacionesReservas) {}

  async solicitar(datos: SolicitudReservaDatos, claveIdempotencia?: string): Promise<SolicitudCreada> {
    const solicitud = await this.endpoints.solicitarReserva(
      datos.viajeId,
      datos.cantidadAsientos,
      datos.metodoPago,
      datos.asientosIds,
      datos.pasajeros,
      datos.acompanantes,
      claveIdempotencia,
      datos.motivoViaje,
      datos.detalleMotivoViaje,
    );
    return this.mapearSolicitud(solicitud);
  }

  async modificar(
    solicitudId: string,
    datos: DatosModificarSolicitudReserva,
  ): Promise<SolicitudCreada> {
    return this.mapearSolicitud(await this.endpoints.modificarSolicitud(
      solicitudId,
      datos.cantidadAsientos,
      datos.metodoPago,
      datos.asientosIds,
    ));
  }

  async decidir(
    ids: string[],
    accion: 'aceptar' | 'rechazar',
  ): Promise<ResultadoDecisionReserva> {
    const resultado = await this.endpoints.decidirSolicitudes(ids, accion);
    return {
      resultados: resultado.resultados.map(item => ({
        solicitudId: item.solicitud_id,
        ok: item.ok,
        estado: item.estado,
        motivo: item.motivo,
      })),
    };
  }

  async cancelar(solicitudId: string): Promise<ResultadoCancelacionReserva> {
    const resultado = await this.endpoints.cancelarSolicitud(solicitudId);
    return { ok: resultado.ok, estado: resultado.estado };
  }

  async guardarPasajero(pasajero: PasajeroReserva): Promise<PasajeroGuardadoReserva> {
    const guardado = await this.endpoints.guardarPasajero(pasajero);
    return {
      id: guardado.id,
      nombre: guardado.nombre,
      apellido: guardado.apellido,
      usuario_id: guardado.usuario_id,
      fecha_nacimiento: guardado.fecha_nacimiento,
      nacionalidad: guardado.nacionalidad,
      genero: guardado.genero,
      tiene_cuenta: guardado.tiene_cuenta,
      metodo_pago: guardado.metodo_pago,
      creado: guardado.creado,
      actualizado: guardado.actualizado,
    };
  }

  async guardarPuntoEncuentro(
    solicitudId: string,
    puntoEncuentro: string,
    coordenadas?: CoordenadasPuntoEncuentro,
  ): Promise<ResultadoPuntoEncuentroReserva> {
    const resultado = await this.endpoints.guardarPuntoEncuentro(
      solicitudId, puntoEncuentro, coordenadas,
    );
    return {
      ok: resultado.ok,
      puntoEncuentro: resultado.punto_encuentro,
      puntoEncuentroActualizado: resultado.punto_encuentro_actualizado,
      puntoEncuentroLatitud: resultado.punto_encuentro_latitud,
      puntoEncuentroLongitud: resultado.punto_encuentro_longitud,
      avisoCercaniaDisponible: resultado.aviso_cercania_disponible,
    };
  }

  private mapearSolicitud(solicitud: Awaited<ReturnType<OperacionesReservas['solicitarReserva']>>): SolicitudCreada {
    return {
      id: solicitud.id,
      estado: solicitud.estado,
      cantidad_asientos: solicitud.cantidad_asientos,
      fecha_salida: solicitud.fecha_salida,
      punto_encuentro: solicitud.punto_encuentro,
      precio_por_asiento: solicitud.precio_por_asiento,
      metodo_pago: solicitud.metodo_pago,
    };
  }
}
