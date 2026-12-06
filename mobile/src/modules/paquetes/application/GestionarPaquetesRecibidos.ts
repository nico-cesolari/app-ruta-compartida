// Archivo: mobile/src/modules/paquetes/application/GestionarPaquetesRecibidos.ts
// ¿Para qué sirve? Expone las operaciones del conductor sobre los paquetes recibidos.
// ¿Qué hace? Delega la consulta y las transiciones de estado al repositorio conectado con el backend.

import type { PackageRequest, PaginaPaquetes } from '../domain/PackageRequest';
import type { PackageRepository } from '../domain/PackageRepository';

export type EstadoPaqueteGestionable = 'aceptado' | 'entregado';

/** Coordina la consulta y actualización de paquetes recibidos por el conductor. */
export class ManageReceivedPackagesUseCase {
  constructor(private readonly paquetes: PackageRepository) {}

  /** Obtiene del backend los paquetes asociados a los viajes del conductor. */
  obtenerRecibidos(): Promise<PackageRequest[]> {
    return this.paquetes.obtenerRecibidos();
  }

  /** Recupera una página de envíos sin descargar todo el historial del conductor. */
  obtenerRecibidosPagina(cursor?: string | null, limite = 30): Promise<PaginaPaquetes> {
    if (this.paquetes.obtenerRecibidosPagina) {
      return this.paquetes.obtenerRecibidosPagina(cursor, limite);
    }
    return this.paquetes.obtenerRecibidos().then(paquetes => ({
      paquetes,
      siguienteCursor: null,
    }));
  }

  /** Envía al backend el nuevo estado solicitado para el paquete. */
  actualizarEstado(id: string, estado: EstadoPaqueteGestionable): Promise<PackageRequest[]> {
    return this.paquetes.actualizarEstadoRecibido(id, estado);
  }

  /** Cambia el estado y recupera solo el envío actualizado cuando el backend lo admite. */
  async actualizarEstadoIndividual(
    id: string, estado: EstadoPaqueteGestionable,
  ): Promise<PackageRequest> {
    if (this.paquetes.actualizarEstadoRecibidoIndividual) {
      return this.paquetes.actualizarEstadoRecibidoIndividual(id, estado);
    }
    const paquetes = await this.paquetes.actualizarEstadoRecibido(id, estado);
    const paquete = paquetes.find(actual => actual.id === id);
    if (!paquete) throw new Error('No se pudo recuperar el envío actualizado.');
    return paquete;
  }
}
