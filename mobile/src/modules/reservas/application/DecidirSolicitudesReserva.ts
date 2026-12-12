// Archivo: mobile/src/modules/reservas/application/DecidirSolicitudesReserva.ts
import type { ReservaRepository } from '../domain/ReservaRepository';
import type { ResultadoDecisionReserva } from '../domain/SolicitudReserva';

export class DecidirSolicitudesReservaUseCase {
  constructor(private readonly reservas: ReservaRepository) {}

  ejecutar(ids: string[], accion: 'aceptar' | 'rechazar'): Promise<ResultadoDecisionReserva> {
    return this.reservas.decidir(ids, accion);
  }
}
