// Archivo: mobile/src/modules/reservas/application/ModificarSolicitudReserva.ts
import type { ReservaRepository } from '../domain/ReservaRepository';
import type { DatosModificarSolicitudReserva, SolicitudCreada } from '../domain/SolicitudReserva';

export class ModificarSolicitudReservaUseCase {
  constructor(private readonly reservas: ReservaRepository) {}

  ejecutar(solicitudId: string, datos: DatosModificarSolicitudReserva): Promise<SolicitudCreada> {
    return this.reservas.modificar(solicitudId, datos);
  }
}
