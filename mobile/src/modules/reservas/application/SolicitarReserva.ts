// Archivo: mobile/src/modules/reservas/application/SolicitarReserva.ts
// ¿Para qué sirve? Expone la acción de solicitar una reserva desde el módulo de reservas.
// ¿Qué hace? Delega el envío al repositorio para que el backend valide y procese la solicitud.

import type { ReservaRepository } from '../domain/ReservaRepository';
import type { SolicitudCreada, SolicitudReservaDatos } from '../domain/SolicitudReserva';

/** Coordina la creación de una solicitud de reserva. */
export class SolicitarReservaUseCase {
  constructor(private readonly reservas: ReservaRepository) {}

  /** Envía los datos de la solicitud al backend a través del repositorio. */
  ejecutar(datos: SolicitudReservaDatos, claveIdempotencia?: string): Promise<SolicitudCreada> {
    return claveIdempotencia
      ? this.reservas.solicitar(datos, claveIdempotencia)
      : this.reservas.solicitar(datos);
  }
}
