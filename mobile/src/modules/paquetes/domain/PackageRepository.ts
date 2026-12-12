// Archivo: mobile/src/modules/paquetes/domain/PackageRepository.ts
import type {
  CheckoutSenaPaquete,
  ConfiguracionPaquetes,
  EstadoSenaPaquete,
  NuevoPaquete,
  PackageRequest,
  PaginaPaquetes,
} from './PackageRequest';

/** Puerto de lectura y gestión de solicitudes de envío. */
export interface PackageRepository {
  solicitar(nuevo: NuevoPaquete): Promise<PackageRequest>;
  obtenerMios(): Promise<PackageRequest[]>;
  obtenerMiosPagina?(cursor?: string | null, limite?: number): Promise<PaginaPaquetes>;
  obtenerRecibidosPagina?(cursor?: string | null, limite?: number): Promise<PaginaPaquetes>;

  cancelar(id: string): Promise<PackageRequest[]>;
  cancelarIndividual?(id: string): Promise<PackageRequest>;
  obtenerRecibidos(): Promise<PackageRequest[]>;
  actualizarEstadoRecibido(id: string, estado: 'aceptado' | 'entregado'): Promise<PackageRequest[]>;
  actualizarEstadoRecibidoIndividual?(id: string, estado: 'aceptado' | 'entregado'): Promise<PackageRequest>;
  iniciarPagoSena(id: string): Promise<CheckoutSenaPaquete>;
  consultarEstadoSena(id: string): Promise<EstadoSenaPaquete>;
  obtenerConfiguracion(): Promise<ConfiguracionPaquetes>;
}
