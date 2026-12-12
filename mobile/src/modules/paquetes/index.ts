// Archivo: mobile/src/modules/paquetes/index.ts
/** API pública del módulo Paquetes: contratos, operaciones y hook de presentación. */
export type {
  PackageRequest,
  PaginaPaquetes,
  NuevoPaquete,
  EstadoPaquete,
  TamanoPaquete,
  MetodoPagoSenaPaquete,
} from './domain/PackageRequest';
export type { PackageRepository } from './domain/PackageRepository';
export { RequestPackageUseCase } from './application/SolicitarPaquete';
export { GetMyPackagesUseCase } from './application/ObtenerMisPaquetes';
export { CancelPackageUseCase } from './application/CancelarPaquete';
export { ManageReceivedPackagesUseCase } from './application/GestionarPaquetesRecibidos';
export type { EstadoPaqueteGestionable } from './application/GestionarPaquetesRecibidos';
export { usePaquetes } from './presentation/usePaquetes';
export { usePaquetesRecibidos } from './presentation/usePaquetesRecibidos';
export type { ServiciosPaquetesRecibidos } from './presentation/usePaquetesRecibidos';
export type { ServiciosPaquetes } from './presentation/usePaquetes';

/** Adaptador HTTP consumido exclusivamente desde la raíz de composición. */
export { PackageRepositoryHttp } from './data/PackageRepositoryHttp';

export { useGestionPaquetesReservas } from './presentation/useGestionPaquetesReservas';

export { PaqueteCard } from './presentation/components/PaqueteCard';

export { IniciarPagoSenaPaqueteUseCase } from './application/IniciarPagoSenaPaquete';
export { ConsultarEstadoSenaPaqueteUseCase } from './application/ConsultarEstadoSenaPaquete';
export { ObtenerConfiguracionPaquetesUseCase } from './application/ObtenerConfiguracionPaquetes';
export type {
  CheckoutSenaPaquete,
  ConfiguracionPaquetes,
  EstadoSenaPaquete,
} from './domain/PackageRequest';
