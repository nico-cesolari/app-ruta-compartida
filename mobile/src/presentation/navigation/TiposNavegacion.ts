// Archivo: mobile/src/presentation/navigation/TiposNavegacion.ts
/** Define los destinos de navegación y los datos requeridos por cada uno. */
import type { Ride } from '../../modules/viajes';
import type { Evento } from '../../modules/eventos';
import type { LocalidadArgentina } from '../../modules/localidades';
import type { SolicitudCreada, EstadoSolicitudReserva } from '../../modules/reservas';
import type { PuntoAnimacion } from '../components/ComponentesReserva';

export type VistaAuth = 'login' | 'correo' | 'registro' | 'recuperar' | 'edad';

/** Datos de búsqueda que pueden precargar el formulario de una nueva alerta. */
export interface BorradorAlertaRuta {
  origen: LocalidadArgentina | null;
  destino: LocalidadArgentina | null;
  fecha: string;
  hora: string;
  pasajeros: string;
  evento: Evento | null;
}

/** Pantallas que se presentan por encima de las pestañas principales. */
export type Subpantalla =
  | { tipo: 'perfil' }
  | { tipo: 'editarPerfil'; volverA?: 'habilitacionConductor' }
  | { tipo: 'configuracion' }
  | { tipo: 'ayudaSoporte' }
  | { tipo: 'pagos'; finalidad?: 'pago' | 'cobro' }
  | { tipo: 'paquete'; viaje: Ride }
  | { tipo: 'misPaquetes' }
  | { tipo: 'publicar' }
  | { tipo: 'solicitudesViaje'; borrador?: BorradorAlertaRuta }
  | { tipo: 'reservas'; vistaInicial?: 'mias' | 'recibidas'; viajeIdInicial?: string | null; navegacionId?: number }
  | { tipo: 'mensajes'; conversacionId?: string; conversacionAmigoId?: string; nombreContactoInicial?: string; mensajeInicialId?: string; desdeTab?: boolean }
  | { tipo: 'notificaciones' }
  | { tipo: 'preferenciasNotificaciones' }
  | { tipo: 'actividades' }
  | { tipo: 'roles' }
  | { tipo: 'habilitacionConductor' }
  | { tipo: 'vehiculos' }
  | { tipo: 'mochileros' }
  | { tipo: 'amigos'; codigoInicial?: string }
  | { tipo: 'eventos'; eventoInicial?: Evento }
  | { tipo: 'perfilPublico'; usuarioId: string }
  | { tipo: 'seguimiento'; viajeId: string; modo: 'conductor' | 'pasajero'; abrirCobroAlEntrar?: boolean; permitirFinalizarSinSeguimiento?: boolean }
  | { tipo: 'reservaConfirmada'; viaje: Ride; asientos: number; estadoSolicitud: EstadoSolicitudReserva; solicitud: SolicitudCreada }
  | { tipo: 'habilitacionConductor' }
  | { tipo: 'misDocumentos'; volverA?: 'habilitacionConductor' }
  | { tipo: 'vehiculos' };

export interface EntradaReserva {
  id: string;
  origen: PuntoAnimacion | null;
}

export interface InfoActualizacion {
  versionActual: string;
  versionDisponible: string;
  urlActualizacion: string;
  obligatoria: boolean;
}