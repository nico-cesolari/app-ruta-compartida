// Archivo: mobile/src/presentation/components/reservas/ModalReservaInicio.tsx
/**
 * Adapta el estado y las acciones de reserva al contrato visual del modal.
 * Mantiene la pantalla de Inicio fuera de los detalles de composición de sus pasos.
 */
import type { EdgeInsets } from 'react-native-safe-area-context';
import type { User } from '../../../modules/identidad';
import {
  identidadPasajeroBorrador,
  identidadPasajeroDto,
  validarFechaNacimientoVisible,
} from '../../../modules/reservas';
import { formatearFechaNacimientoVisible } from '../../../core/utils/fechaNacimiento';
import { SolicitudReservaModalInicio } from './SolicitudReservaModalInicio';
import type { EstadoReservaInicio } from '../../hooks/useEstadoReservaInicio';
import type { FlujoReservaInicio } from '../../hooks/useFlujoReservaInicio';

const OPCIONES_METODO_PAGO = [
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'transferencia', etiqueta: 'Transferencia' },
  { valor: 'mercadopago', etiqueta: 'Mercado Pago' },
] as const;

function etiquetaMetodoPago(metodo: string): string {
  return OPCIONES_METODO_PAGO.find(opcion => opcion.valor === metodo)?.etiqueta ?? metodo;
}

interface Props {
  reserva: EstadoReservaInicio;
  flujo: FlujoReservaInicio;
  usuario: User | null;
  insets: EdgeInsets;
  alturaMaxima: number;
  alturaTeclado: number;
  reducirMovimiento: boolean | null;
}

/** Renderiza el modal con los datos vigentes del wizard de reserva. */
export function ModalReservaInicio({
  reserva,
  flujo,
  usuario,
  insets,
  alturaMaxima,
  alturaTeclado,
  reducirMovimiento,
}: Props) {
  const {
    viajeReserva,
    enviandoReserva,
    asientosSeleccionados,
    layoutAsientosReserva,
    asientosBloqueadosReserva,
    asientosDisponiblesReserva,
    numerosAsientosReserva,
    cantidadSeleccionadaReserva,
    pasajerosReserva,
    cambiarMetodoPagoPasajero,
    metodosPagoDisponiblesReserva,
    mismoMetodoPagoParaTodos,
    setMismoMetodoPagoParaTodos,
    editarPasajeroReserva,
    cambiarModoPasajero,
    seleccionarYoComoPasajero,
    seleccionarPasajeroGuardado,
    seleccionarAmigoComoPasajero,
    mensajeEstadoReserva,
    errorSeleccionAsientos,
    pasajerosListosParaEnviar,
  } = reserva;
  const {
    pasoReserva,
    viajaConMascotaReserva,
    setViajaConMascotaReserva,
    detalleMascotasReserva,
    setDetalleMascotasReserva,
    viajaConBebeReserva,
    setViajaConBebeReserva,
    detalleBebesReserva,
    setDetalleBebesReserva,
    confirmoCondicionesBebeReserva,
    motivoViajeReserva,
    setMotivoViajeReserva,
    detalleMotivoViajeReserva,
    setDetalleMotivoViajeReserva,
    setConfirmoCondicionesBebeReserva,
    amigosReserva,
    pasajerosGuardadosReserva,
    cargandoPasajerosReserva,
    cargandoPlanoAsientos,
    errorPlanoAsientos,
    reintentarCargarPlanoAsientos,
    desplazamientoCierreReserva,
    opacidadCierreReserva,
    cerrarSolicitudReserva,
    alCambiarAsientos,
    volverPasoReserva,
    continuarPasoReserva,
    reservar,
  } = flujo;

  return (
    <SolicitudReservaModalInicio
      viaje={viajeReserva}
      enviando={enviandoReserva}
      cargandoPlanoAsientos={cargandoPlanoAsientos}
      errorPlanoAsientos={errorPlanoAsientos}
      onReintentarPlanoAsientos={reintentarCargarPlanoAsientos}
      paso={pasoReserva}
      motivoViaje={motivoViajeReserva}
      onCambiarMotivoViaje={setMotivoViajeReserva}
      detalleMotivoViaje={detalleMotivoViajeReserva}
      onCambiarDetalleMotivoViaje={setDetalleMotivoViajeReserva}
      interfaz={{
        insetsTop: insets.top,
        insetsBottom: insets.bottom,
        alturaMaxima,
        alturaTeclado,
        reducirMovimiento: Boolean(reducirMovimiento),
        opacidadCierre: opacidadCierreReserva,
        desplazamientoCierre: desplazamientoCierreReserva,
      }}
      asientos={{
        selector: {
          layout: layoutAsientosReserva,
          bloqueados: asientosBloqueadosReserva,
          ocupados: viajeReserva?.asientosOcupados ?? [],
          noDisponibles: viajeReserva?.asientosNoDisponibles ?? [],
          reservados: viajeReserva?.asientosReservados ?? [],
          reservadosPendientes: viajeReserva?.asientosReservadosPendientes ?? [],
          seleccionados: asientosSeleccionados,
          maximoSeleccionable: asientosDisponiblesReserva,
          precioPorAsiento: viajeReserva?.precio ?? 0,
          monedaCodigo: viajeReserva?.monedaCodigo,
          monedaDecimales: viajeReserva?.monedaDecimales,
          cantidadAsientos: viajeReserva?.asientosTotales,
          vehiculoModelo: viajeReserva?.vehiculoMarcaModelo ?? viajeReserva?.tipoVehiculo,
          ocupadosConductor: viajeReserva?.asientosOcupadosConductor ?? [],
          deshabilitado: enviandoReserva || asientosDisponiblesReserva <= 0,
          onChange: alCambiarAsientos,
        },
        seleccionados: asientosSeleccionados,
        numeros: numerosAsientosReserva,
        cantidadSeleccionada: cantidadSeleccionadaReserva,
        disponibles: asientosDisponiblesReserva,
      }}
      acompanantes={viajeReserva?.aceptaMascotas || viajeReserva?.aceptaBebes ? {
        viaje: viajeReserva,
        viajaConMascota: viajaConMascotaReserva,
        setViajaConMascota: setViajaConMascotaReserva,
        detalleMascotas: detalleMascotasReserva,
        setDetalleMascotas: setDetalleMascotasReserva,
        viajaConBebe: viajaConBebeReserva,
        setViajaConBebe: setViajaConBebeReserva,
        detalleBebes: detalleBebesReserva,
        setDetalleBebes: setDetalleBebesReserva,
        confirmoCondicionesBebe: confirmoCondicionesBebeReserva,
        setConfirmoCondicionesBebe: setConfirmoCondicionesBebeReserva,
        enviando: enviandoReserva,
      } : null}
      pasajeros={{
        cantidadSeleccionada: cantidadSeleccionadaReserva,
        pasajeros: pasajerosReserva,
        numerosAsientos: numerosAsientosReserva,
        asientosSeleccionados,
        usuario,
        amigos: amigosReserva,
        pasajerosGuardados: pasajerosGuardadosReserva,
        cargandoAcompanantes: cargandoPasajerosReserva,
        mismoMetodoPagoParaTodos,
        setMismoMetodoPagoParaTodos,
        metodosPagoDisponibles: metodosPagoDisponiblesReserva,
        enviando: enviandoReserva,
        editarPasajero: editarPasajeroReserva,
        cambiarModoPasajero,
        seleccionarYo: seleccionarYoComoPasajero,
        seleccionarAmigo: seleccionarAmigoComoPasajero,
        seleccionarGuardado: seleccionarPasajeroGuardado,
        identidadBorrador: identidadPasajeroBorrador,
        identidadGuardada: identidadPasajeroDto,
        formatearFechaNacimiento: formatearFechaNacimientoVisible,
        validarFechaNacimiento: validarFechaNacimientoVisible,
        etiquetaMetodoPago,
        cambiarMetodoPago: cambiarMetodoPagoPasajero,
      }}
      resumen={{
        motivoViaje: motivoViajeReserva,
        pasajeros: pasajerosReserva,
        viajaConMascota: viajaConMascotaReserva,
        viajaConBebe: viajaConBebeReserva,
        mensajeEstado: mensajeEstadoReserva,
        errorSeleccionAsientos,
        pasajerosListosParaEnviar,
        etiquetaMetodoPago,
      }}
      acciones={{
        cerrar: () => { void cerrarSolicitudReserva(); },
        limpiarAsientos: () => alCambiarAsientos([]),
        volver: volverPasoReserva,
        continuar: continuarPasoReserva,
        reservar,
      }}
    />
  );
}
