// Archivo: mobile/src/modules/reservas/application/GuardarPuntoEncuentroReserva.ts
import type { ReservaRepository } from '../domain/ReservaRepository';
import type {
  CoordenadasPuntoEncuentro,
  ResultadoPuntoEncuentroReserva,
} from '../domain/SolicitudReserva';

export class GuardarPuntoEncuentroReservaUseCase {
  constructor(private readonly reservas: ReservaRepository) {}

  ejecutar(
    solicitudId: string,
    puntoEncuentro: string,
    coordenadas?: CoordenadasPuntoEncuentro,
  ): Promise<ResultadoPuntoEncuentroReserva> {
    return this.reservas.guardarPuntoEncuentro(solicitudId, puntoEncuentro, coordenadas);
  }
}
