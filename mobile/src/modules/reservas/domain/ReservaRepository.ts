// Archivo: mobile/src/modules/reservas/domain/ReservaRepository.ts
import type {
  DatosModificarSolicitudReserva,
  ResultadoCancelacionReserva,
  ResultadoDecisionReserva,
  ResultadoPuntoEncuentroReserva,
  CoordenadasPuntoEncuentro,
  SolicitudCreada,
  SolicitudReservaDatos,
  PasajeroReserva,
  PasajeroGuardadoReserva,
} from './SolicitudReserva';

export interface ReservaRepository {
  solicitar(datos: SolicitudReservaDatos, claveIdempotencia?: string): Promise<SolicitudCreada>;
  modificar(solicitudId: string, datos: DatosModificarSolicitudReserva): Promise<SolicitudCreada>;
  decidir(ids: string[], accion: 'aceptar' | 'rechazar'): Promise<ResultadoDecisionReserva>;
  cancelar(solicitudId: string): Promise<ResultadoCancelacionReserva>;
  guardarPuntoEncuentro(
    solicitudId: string,
    puntoEncuentro: string,
    coordenadas?: CoordenadasPuntoEncuentro,
  ): Promise<ResultadoPuntoEncuentroReserva>;
  guardarPasajero(pasajero: PasajeroReserva): Promise<PasajeroGuardadoReserva>;
}
