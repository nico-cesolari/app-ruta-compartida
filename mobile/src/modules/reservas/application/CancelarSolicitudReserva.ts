// Archivo: mobile/src/modules/reservas/application/CancelarSolicitudReserva.ts
import type { ReservaRepository } from '../domain/ReservaRepository';
import type { ResultadoCancelacionReserva } from '../domain/SolicitudReserva';

export class CancelarSolicitudReservaUseCase {
  constructor(private readonly reservas: ReservaRepository) {}

  ejecutar(solicitudId: string): Promise<ResultadoCancelacionReserva> {
    return this.reservas.cancelar(solicitudId);
  }
}
