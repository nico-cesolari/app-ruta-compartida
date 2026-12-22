// Archivo: mobile/src/di/container.ts
/** Construye y comparte las dependencias de la aplicación. */
import { AppConfig } from '../core/config/AppConfig';
import { RnBiometricService } from '../core/biometrics/RnBiometricService';
import { BiometricService } from '../core/biometrics/BiometricService';
import { AxiosHttpClient } from '../core/http/AxiosHttpClient';
import { RnImagePickerService } from '../core/media/RnImagePickerService';
import { ImagePickerService } from '../core/media/ImagePickerService';
import { PermissionsService } from '../core/permissions/PermissionsService';
import { RnPermissionsService } from '../core/permissions/RnPermissionsService';
import { AsyncKeyValueStorage } from '../core/storage/AsyncKeyValueStorage';
import { SecureTokenStorage } from '../core/storage/SecureTokenStorage';
import { KeyValueStorage } from '../core/storage/KeyValueStorage';
import { AuthorizedApi } from '../data/datasources/AuthorizedApi';
import { ConfiguracionMonedaApi } from '../data/datasources/ConfiguracionMonedaApi';
import { ViajesApi } from '../data/datasources/ViajesApi';
import {
  AmigosRepositoryHttp,
  CrearInvitacionAmistadUseCase,
  ObtenerAmigosUseCase,
  ObtenerInvitacionAmistadUseCase,
  ObtenerSolicitudesAmistadUseCase,
  ResolverInvitacionAmistadUseCase,
  ResolverSolicitudAmistadUseCase,
} from '../modules/amigos';
import type { ServiciosAmigos } from '../modules/amigos';
import type { ServiciosReservasPantalla } from '../modules/reservas';
import {
  AppleIdentityProvider,
  AuthRemoteDataSource,
  AuthRepositoryImpl,
  GoogleIdentityProvider,
  RegisterWithEmailUseCase,
  RequestPasswordRecoveryUseCase,
  ResetPasswordUseCase,
  RestoreSessionUseCase,
  SignInWithAppleUseCase,
  SignInWithEmailUseCase,
  SignInWithGoogleUseCase,
  SignOutUseCase,
} from '../modules/identidad';
import {
  CrearEventoUseCase,
  EventoRepositoryHttp,
  ListarEventosUseCase,
  ObtenerDetalleEventoUseCase,
} from '../modules/eventos';
import {
  ConversacionesChatRepositoryHttp,
  ObtenerConversacionesChatUseCase,
} from '../modules/mensajeria';
import {
  MochilerosRepositoryHttp,
  type MochilerosRepository,
} from '../modules/mochileros';
import {
  AddPaymentMethodUseCase,
  GetPaymentMethodsUseCase,
  PaymentRepositoryImpl,
  RemovePaymentMethodUseCase,
  SetPrimaryPaymentMethodUseCase,
} from '../modules/pagos';
import {
  CancelPackageUseCase,
  ConsultarEstadoSenaPaqueteUseCase,
  GetMyPackagesUseCase,
  IniciarPagoSenaPaqueteUseCase,
  ObtenerConfiguracionPaquetesUseCase,
  ManageReceivedPackagesUseCase,
  PackageRepositoryHttp,
  RequestPackageUseCase,
} from '../modules/paquetes';
import {
  ProfileRepositoryImpl,
  UpdateProfileUseCase,
} from '../modules/perfil';
import {
  ReservaRepositoryImpl,
  SolicitarReservaUseCase,
  ModificarSolicitudReservaUseCase,
  DecidirSolicitudesReservaUseCase,
  CancelarSolicitudReservaUseCase,
  GuardarPuntoEncuentroReservaUseCase,
  GuardarPasajeroReservaUseCase,
  crearReservasEndpoints,
  type OperacionesReservas,
} from '../modules/reservas';
import {
  LocalidadRecienteRepositoryLocal,
  ObtenerLocalidadesRecientes,
  RegistrarLocalidadReciente,
} from '../modules/localidades';
import {
  RegistrarTicketSoporteUseCase,
  TicketSoporteRepositoryHttp,
} from '../modules/soporte';
import {
  GetAvailableRidesUseCase,
  ObtenerResumenConductorUseCase,
  ResumenConductorRepositoryHttp,
  RideRepositoryImpl,
} from '../modules/viajes';

/** Conjunto de casos de uso que consume la capa de presentación. */
export interface Container {
  signIn: SignInWithGoogleUseCase;
  signInWithApple: SignInWithAppleUseCase;
  signInWithEmail: SignInWithEmailUseCase;
  registerWithEmail: RegisterWithEmailUseCase;
  signOut: SignOutUseCase;
  requestPasswordRecovery: RequestPasswordRecoveryUseCase;
  mochileros: MochilerosRepository;
  resetPassword: ResetPasswordUseCase;
  restoreSession: RestoreSessionUseCase;
  getAvailableRides: GetAvailableRidesUseCase;
  obtenerResumenConductor: ObtenerResumenConductorUseCase;
  obtenerConversacionesChat: ObtenerConversacionesChatUseCase;
  updateProfile: UpdateProfileUseCase;
  getPaymentMethods: GetPaymentMethodsUseCase;
  addPaymentMethod: AddPaymentMethodUseCase;
  setPrimaryPaymentMethod: SetPrimaryPaymentMethodUseCase;
  removePaymentMethod: RemovePaymentMethodUseCase;
  registrarTicketSoporte: RegistrarTicketSoporteUseCase;
  requestPackage: RequestPackageUseCase;
  getMyPackages: GetMyPackagesUseCase;
  cancelPackage: CancelPackageUseCase;
  manageReceivedPackages: ManageReceivedPackagesUseCase;
  iniciarPagoSenaPaquete: IniciarPagoSenaPaqueteUseCase;
  consultarEstadoSenaPaquete: ConsultarEstadoSenaPaqueteUseCase;
  obtenerConfiguracionPaquetes: ObtenerConfiguracionPaquetesUseCase;
  /** Selector de fotos de la galería. */
  fotos: ImagePickerService;
  /** Configura el SDK de Google (se llama una vez al arrancar). */
  configurarIdentidad: () => void;
  /** Permisos del dispositivo (ubicación, notificaciones). */
  permisos: PermissionsService;
  /** Biometría (Face ID). */
  biometria: BiometricService;
  /** Almacenamiento local para banderas simples. */
  storage: KeyValueStorage;
  viajesApi: ViajesApi;
  configuracionMoneda: ConfiguracionMonedaApi;
  reservas: Pick<OperacionesReservas, 'obtenerPasajerosGuardados' | 'obtenerMisSolicitudes' | 'obtenerSolicitudes' | 'obtenerContextoSolicitud'> & {
    guardarPasajero: GuardarPasajeroReservaUseCase;
    solicitar: SolicitarReservaUseCase;
    modificar: ModificarSolicitudReservaUseCase;
    decidir: DecidirSolicitudesReservaUseCase;
    cancelar: CancelarSolicitudReservaUseCase;
    guardarPuntoEncuentroUseCase: GuardarPuntoEncuentroReservaUseCase;
  };
  amigos: ServiciosAmigos;
  serviciosReservas: ServiciosReservasPantalla;
  obtenerLocalidadesRecientes: ObtenerLocalidadesRecientes;
  registrarLocalidadReciente: RegistrarLocalidadReciente;
  eventos: {
    listar: ListarEventosUseCase;
    obtenerDetalle: ObtenerDetalleEventoUseCase;
    crear: CrearEventoUseCase;
  };
}

/** Construye todo el grafo de dependencias y devuelve los casos de uso listos. */
function crearContainer(): Container {
  // core
  const http = new AxiosHttpClient(AppConfig.apiBaseUrl, AppConfig.timeoutMs);
  const storage = new AsyncKeyValueStorage();
  const secureTokenStorage = new SecureTokenStorage();
  const localidadesRecientesRepo = new LocalidadRecienteRepositoryLocal(storage);
  const permisos = new RnPermissionsService();
  const biometria = new RnBiometricService();

  // data
  const identidadGoogle = new GoogleIdentityProvider();
  const identidadApple = new AppleIdentityProvider();
  const authRemoto = new AuthRemoteDataSource(http);
  const authRepo = new AuthRepositoryImpl(
    authRemoto,
    secureTokenStorage,
    AppConfig.tokenStorageKey,
    AppConfig.refreshTokenStorageKey,
  );
  const api = new AuthorizedApi(
    http,
    secureTokenStorage,
    AppConfig.tokenStorageKey,
    AppConfig.refreshTokenStorageKey,
  );
  const mochileros = new MochilerosRepositoryHttp(api);
  const viajesApi = new ViajesApi(api);
  const configuracionMoneda = new ConfiguracionMonedaApi(http);
  const reservasEndpoints = crearReservasEndpoints(api);
  const rideRepo = new RideRepositoryImpl(viajesApi);
  const resumenConductorRepo = new ResumenConductorRepositoryHttp(
    viajesApi,
    viajeId => reservasEndpoints.obtenerSolicitudes(viajeId),
  );
  const conversacionesChatRepo = new ConversacionesChatRepositoryHttp(viajesApi);
  const amigosRepo = new AmigosRepositoryHttp(api);
  const reservaRepo = new ReservaRepositoryImpl(reservasEndpoints);
  const solicitarReserva = new SolicitarReservaUseCase(reservaRepo);
  const modificarSolicitudReserva = new ModificarSolicitudReservaUseCase(reservaRepo);
  const decidirSolicitudesReserva = new DecidirSolicitudesReservaUseCase(reservaRepo);
  const cancelarSolicitudReserva = new CancelarSolicitudReservaUseCase(reservaRepo);
  const guardarPuntoEncuentroReserva = new GuardarPuntoEncuentroReservaUseCase(reservaRepo);
  const guardarPasajeroReserva = new GuardarPasajeroReservaUseCase(reservaRepo);
  const eventoRepo = new EventoRepositoryHttp(viajesApi);
  const profileRepo = new ProfileRepositoryImpl(api);
  const paymentRepo = new PaymentRepositoryImpl(api);
  const packageRepo = new PackageRepositoryHttp(api);
  const getMyPackages = new GetMyPackagesUseCase(packageRepo);
  const cancelPackage = new CancelPackageUseCase(packageRepo);
  const manageReceivedPackages = new ManageReceivedPackagesUseCase(packageRepo);
  const iniciarPagoSenaPaquete = new IniciarPagoSenaPaqueteUseCase(packageRepo);
  const consultarEstadoSenaPaquete = new ConsultarEstadoSenaPaqueteUseCase(packageRepo);
  const obtenerConfiguracionPaquetes = new ObtenerConfiguracionPaquetesUseCase(packageRepo);
  const soporteRepo = new TicketSoporteRepositoryHttp(api);
  const obtenerAmigos = new ObtenerAmigosUseCase(amigosRepo);
  const obtenerSolicitudesAmistad = new ObtenerSolicitudesAmistadUseCase(amigosRepo);
  const obtenerInvitacionAmistad = new ObtenerInvitacionAmistadUseCase(amigosRepo);
  const crearInvitacionAmistad = new CrearInvitacionAmistadUseCase(amigosRepo);
  const resolverInvitacionAmistad = new ResolverInvitacionAmistadUseCase(amigosRepo);
  const resolverSolicitudAmistad = new ResolverSolicitudAmistadUseCase(amigosRepo);
  const fotos = new RnImagePickerService();

  // domain
  return {
    signIn: new SignInWithGoogleUseCase(identidadGoogle, authRepo),
    signInWithApple: new SignInWithAppleUseCase(identidadApple, authRepo),
    signInWithEmail: new SignInWithEmailUseCase(authRepo),
    registerWithEmail: new RegisterWithEmailUseCase(authRepo),
    signOut: new SignOutUseCase(identidadGoogle, authRepo),
    requestPasswordRecovery: new RequestPasswordRecoveryUseCase(authRepo),
    resetPassword: new ResetPasswordUseCase(authRepo),
    restoreSession: new RestoreSessionUseCase(authRepo),
    getAvailableRides: new GetAvailableRidesUseCase(rideRepo),
    obtenerResumenConductor: new ObtenerResumenConductorUseCase(resumenConductorRepo),
    obtenerConversacionesChat: new ObtenerConversacionesChatUseCase(conversacionesChatRepo),

    updateProfile: new UpdateProfileUseCase(profileRepo),
    getPaymentMethods: new GetPaymentMethodsUseCase(paymentRepo),
    addPaymentMethod: new AddPaymentMethodUseCase(paymentRepo),
    setPrimaryPaymentMethod: new SetPrimaryPaymentMethodUseCase(paymentRepo),
    removePaymentMethod: new RemovePaymentMethodUseCase(paymentRepo),
    registrarTicketSoporte: new RegistrarTicketSoporteUseCase(soporteRepo),
    requestPackage: new RequestPackageUseCase(packageRepo),
    getMyPackages,
    cancelPackage,
    manageReceivedPackages,
    iniciarPagoSenaPaquete,
    consultarEstadoSenaPaquete,
    obtenerConfiguracionPaquetes,
    fotos,
    configurarIdentidad: () => identidadGoogle.configurar(),
    permisos,
    biometria,
    storage,
    mochileros,
    viajesApi,
    configuracionMoneda,
    serviciosReservas: {
      obtenerRoles: () => viajesApi.obtenerRoles(),
      obtenerMisViajes: () => viajesApi.obtenerMisViajes(),
      obtenerMisSolicitudes: () => reservasEndpoints.obtenerMisSolicitudes(),
      obtenerDetalleViaje: viajeId => viajesApi.obtenerViaje(viajeId),
      obtenerDetallesViajes: viajeIds => viajesApi.obtenerViajesPorIds(viajeIds),
      obtenerSolicitudes: viajeId => reservasEndpoints.obtenerSolicitudes(viajeId),
      obtenerSolicitudesRecibidas: () => reservasEndpoints.obtenerSolicitudesRecibidas(),
      obtenerPaquetes: () => getMyPackages.ejecutar(),
      cancelarPaquete: id => cancelPackage.ejecutar(id),
      cancelarPaqueteIndividual: id => cancelPackage.ejecutarIndividual(id),
      obtenerPaquetesRecibidos: () => manageReceivedPackages.obtenerRecibidos(),
      obtenerPaquetesRecibidosPagina: (cursor, limite) => manageReceivedPackages.obtenerRecibidosPagina(cursor, limite),
      decidirSolicitudes: (ids, accion) => decidirSolicitudesReserva.ejecutar(ids, accion),
      decidirSolicitudIndividual: (solicitudId, body) => reservasEndpoints.decidirSolicitudIndividual(solicitudId, body),
      proponerCantidadParcial: (solicitudId, cantidad) => reservasEndpoints.proponerCantidadParcial(solicitudId, cantidad),
      responderPropuesta: (solicitudId, body) => reservasEndpoints.responderPropuesta(solicitudId, body),
      guardarEncuentrosPasajeros: (solicitudId, encuentros) => reservasEndpoints.guardarEncuentrosPasajeros(solicitudId, encuentros),
      cancelarSolicitudConductor: (solicitudId, motivo) => reservasEndpoints.cancelarSolicitudConductor(solicitudId, motivo),
      iniciarCheckoutSena: async paqueteId => {
        const checkout = await iniciarPagoSenaPaquete.ejecutar(paqueteId);
        return { init_point: checkout.initPoint };
      },
      consultarEstadoSena: async paqueteId => {
        const estado = await consultarEstadoSenaPaquete.ejecutar(paqueteId);
        return { estado_pago_sena: estado.estadoPagoSena };
      },
      actualizarEstadoPaquete: (id, estado) => manageReceivedPackages.actualizarEstado(id, estado),
      actualizarEstadoPaqueteIndividual: (id, estado) => manageReceivedPackages.actualizarEstadoIndividual(id, estado),
      modificarSolicitud: (id, cantidad, metodo, asientos) => modificarSolicitudReserva.ejecutar(id, {
        cantidadAsientos: cantidad,
        metodoPago: metodo,
        asientosIds: asientos,
      }),
      cancelarSolicitud: id => cancelarSolicitudReserva.ejecutar(id),
      guardarPuntoEncuentro: async (id, punto, coordenadas) => {
        const resultado = await guardarPuntoEncuentroReserva.ejecutar(id, punto, coordenadas);
        return {
          punto_encuentro: resultado.puntoEncuentro,
          punto_encuentro_actualizado: resultado.puntoEncuentroActualizado,
          punto_encuentro_latitud: resultado.puntoEncuentroLatitud,
          punto_encuentro_longitud: resultado.puntoEncuentroLongitud,
          aviso_cercania_disponible: resultado.avisoCercaniaDisponible,
        };
      },
      limpiarHistorial: () => viajesApi.limpiarHistorialPersonal(),
      invalidarCache: () => viajesApi.invalidarCache(),
    },
    reservas: {
      obtenerPasajerosGuardados: () => reservasEndpoints.obtenerPasajerosGuardados(),
      obtenerMisSolicitudes: () => reservasEndpoints.obtenerMisSolicitudes(),
      obtenerSolicitudes: viajeId => reservasEndpoints.obtenerSolicitudes(viajeId),
      obtenerContextoSolicitud: solicitudId => reservasEndpoints.obtenerContextoSolicitud(solicitudId),
      solicitar: solicitarReserva,
      modificar: modificarSolicitudReserva,
      decidir: decidirSolicitudesReserva,
      cancelar: cancelarSolicitudReserva,
      guardarPuntoEncuentroUseCase: guardarPuntoEncuentroReserva,
      guardarPasajero: guardarPasajeroReserva,
    },
    amigos: {
      obtenerAmigos: () => obtenerAmigos.ejecutar(),
      obtenerSolicitudes: () => obtenerSolicitudesAmistad.ejecutar(),
      obtenerVistaInvitacion: codigo => obtenerInvitacionAmistad.ejecutar(codigo),
      crearInvitacion: () => crearInvitacionAmistad.ejecutar(),
      aceptarInvitacion: codigo => resolverInvitacionAmistad.aceptar(codigo),
      rechazarInvitacion: codigo => resolverInvitacionAmistad.rechazar(codigo),
      aceptarSolicitud: id => resolverSolicitudAmistad.aceptar(id),
      rechazarSolicitud: id => resolverSolicitudAmistad.rechazar(id),
    },
    obtenerLocalidadesRecientes: new ObtenerLocalidadesRecientes(localidadesRecientesRepo),
    registrarLocalidadReciente: new RegistrarLocalidadReciente(localidadesRecientesRepo),
    eventos: {
      listar: new ListarEventosUseCase(eventoRepo),
      obtenerDetalle: new ObtenerDetalleEventoUseCase(eventoRepo),
      crear: new CrearEventoUseCase(eventoRepo),
    },
  };
}

/** Instancia única (singleton) compartida por toda la app. */
export const container: Container = crearContainer();
