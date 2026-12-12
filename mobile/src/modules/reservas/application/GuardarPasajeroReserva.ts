// Archivo: mobile/src/modules/reservas/application/GuardarPasajeroReserva.ts
import type { ReservaRepository } from '../domain/ReservaRepository';
import type { PasajeroGuardadoReserva, PasajeroReserva } from '../domain/SolicitudReserva';

/** Delega el guardado del pasajero al servicio remoto. */
export class GuardarPasajeroReservaUseCase {
  constructor(private readonly reservas: ReservaRepository) {}

  ejecutar(pasajero: PasajeroReserva): Promise<PasajeroGuardadoReserva> {
    return this.reservas.guardarPasajero(pasajero);
  }
}
