// Archivo: mobile/src/modules/reservas/presentation/ServiciosReservasPantalla.ts
import type { RolViajes, ViajeDto } from '../../viajes';
import type {
  SolicitudDto,
  DecisionSolicitudConductorDto,
  ResultadoDecisionIndividualDto,
  EncuentroPasajeroBodyDto,
  ResultadoEncuentrosPasajerosDto,
  ResultadoCancelacionConductorDto,
  RespuestaPropuestaParcialBodyDto,
  ResultadoPropuestaParcialDto,
} from '../data/dto/ReservasDtos';
import type { PackageRequest, PaginaPaquetes } from '../../paquetes';
import type { SolicitudCreada } from '../domain/SolicitudReserva';

/** Operaciones que la raíz de composición entrega a la pantalla de reservas. */
export interface ServiciosReservasPantalla {
  obtenerRoles: () => Promise<RolViajes[]>;
  obtenerMisViajes: () => Promise<ViajeDto[]>;
  obtenerMisSolicitudes: () => Promise<SolicitudDto[]>;
  obtenerDetalleViaje: (viajeId: string) => Promise<ViajeDto>;
  obtenerDetallesViajes: (viajeIds: string[]) => Promise<Record<string, ViajeDto>>;
  obtenerSolicitudes: (viajeId: string) => Promise<SolicitudDto[]>;
  obtenerSolicitudesRecibidas?: () => Promise<SolicitudDto[]>;
  obtenerPaquetes: () => Promise<PackageRequest[]>;
  cancelarPaquete: (paqueteId: string) => Promise<PackageRequest[]>;
  cancelarPaqueteIndividual?: (paqueteId: string) => Promise<PackageRequest>;
  obtenerPaquetesRecibidos: () => Promise<PackageRequest[]>;
  obtenerPaquetesRecibidosPagina?: (cursor?: string | null, limite?: number) => Promise<PaginaPaquetes>;
  decidirSolicitudes: (ids: string[], accion: 'aceptar' | 'rechazar') => Promise<{ resultados: { ok: boolean }[] }>;
  iniciarCheckoutSena: (paqueteId: string) => Promise<{ init_point: string }>;
  consultarEstadoSena: (paqueteId: string) => Promise<{ estado_pago_sena: 'pendiente' | 'pagada' | 'pendiente_verificacion' }>;
  actualizarEstadoPaquete: (paqueteId: string, estado: 'aceptado' | 'entregado') => Promise<PackageRequest[]>;
  actualizarEstadoPaqueteIndividual?: (paqueteId: string, estado: 'aceptado' | 'entregado') => Promise<PackageRequest>;
  modificarSolicitud: (solicitudId: string, cantidad: number, metodo: 'efectivo' | 'transferencia' | 'mercadopago', asientos: string[]) => Promise<SolicitudCreada>;
  cancelarSolicitud: (solicitudId: string) => Promise<unknown>;
  guardarPuntoEncuentro: (
    solicitudId: string,
    punto: string,
    coordenadas?: { latitud: number; longitud: number },
  ) => Promise<{
    punto_encuentro: string;
    punto_encuentro_actualizado?: string | null;
    punto_encuentro_latitud?: number | null;
    punto_encuentro_longitud?: number | null;
    aviso_cercania_disponible?: boolean;
  }>;
  limpiarHistorial: () => Promise<unknown>;
  invalidarCache: () => void;
  decidirSolicitudIndividual: (solicitudId: string, body: DecisionSolicitudConductorDto) => Promise<ResultadoDecisionIndividualDto>;
  proponerCantidadParcial: (solicitudId: string, cantidadAsientos: number) => Promise<ResultadoPropuestaParcialDto>;
  responderPropuesta: (solicitudId: string, body: RespuestaPropuestaParcialBodyDto) => Promise<ResultadoPropuestaParcialDto>;
  guardarEncuentrosPasajeros: (solicitudId: string,encuentros: EncuentroPasajeroBodyDto[]) => Promise<ResultadoEncuentrosPasajerosDto>;
  cancelarSolicitudConductor: (solicitudId: string,motivo?: string) => Promise<ResultadoCancelacionConductorDto>;
}
