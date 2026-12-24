// Archivo: mobile/src/modules/reservas/presentation/components/ActividadCronologicaItem.tsx
import React, { type MutableRefObject } from 'react';
import { Animated, type ViewInstance } from 'react-native';
import type { SolicitudDto, RespuestaPropuestaParcialBodyDto } from '../../data/dto/ReservasDtos';
import type { ViajeDto } from '../../../viajes';
import type { PackageRequest } from '../../../paquetes';
import type { ActividadCronologica } from '../../../actividades';
import type { EstadoChip } from '../../../../presentation/components/ChipEstado';

type ActividadPasajeroCronologica = ActividadCronologica<SolicitudDto, PackageRequest>;
import { PaqueteCard } from '../../../paquetes';
import { ReservaSolicitadaCard } from '../../../../presentation/components/ComponentesReserva';

interface Props {
  actividad: ActividadPasajeroCronologica;
  filtroActividad: 'proximas' | 'pasadas' | 'canceladas';
  etiquetaEstadoTemporal?: string;
  estadoVisualTemporal?: EstadoChip;
  ocultarResumenEstado?: boolean;
  destacada?: boolean;
  mostrarPuntoEncuentro?: boolean;
  reservaEntradaId?: string | null;
  tarjetaEntradaRef: MutableRefObject<ViewInstance | null>;
  medirTarjetaEntrada: () => void;
  cascadaEntradaActiva: boolean;
  idEntradaReservaPreparada: string | null;
  morphTarjeta: Animated.Value;
  detallesViajes: Record<string, ViajeDto>;
  onAbrirPerfilPublico?: (usuarioId: string) => void;
  onCompartirPdf: (solicitud: SolicitudDto) => void;
  onAbrirChatDeViaje?: (viajeId: string, nombreContacto?: string) => void;
  onCancelarSolicitud: (solicitud: SolicitudDto) => void;
  onEditarSolicitud: (solicitud: SolicitudDto) => void;
  onResponderPropuesta: (solicitud: SolicitudDto, body: RespuestaPropuestaParcialBodyDto) => Promise<void>;
  reducirMovimiento: boolean | null;
  actividadPasada: (actividad: ActividadPasajeroCronologica) => boolean;
  cancelarPaquete: (id: string) => void;
  pagarSena: (id: string) => void;
  verificarSena: (id: string) => void;
  paquetesProcesando: ReadonlySet<string>;
}

/** Renderiza una fila de la cronología: reserva con transición o envío de paquete. */
export const ActividadCronologicaItem = React.memo(function ActividadCronologicaItem({
  actividad,
  filtroActividad,
  etiquetaEstadoTemporal,
  estadoVisualTemporal,
  ocultarResumenEstado,
  destacada,
  mostrarPuntoEncuentro,
  reservaEntradaId,
  tarjetaEntradaRef,
  medirTarjetaEntrada,
  cascadaEntradaActiva,
  idEntradaReservaPreparada,
  morphTarjeta,
  detallesViajes,
  onAbrirPerfilPublico,
  onCompartirPdf,
  onAbrirChatDeViaje,
  onCancelarSolicitud,
  onEditarSolicitud,
  onResponderPropuesta,
  reducirMovimiento,
  actividadPasada,
  cancelarPaquete,
  pagarSena,
  verificarSena,
  paquetesProcesando,
}: Props) {
  if (actividad.tipo === 'reserva') {
    const solicitud = actividad.solicitud;
    const esEntradaAnimada = filtroActividad === 'proximas'
      && Boolean(reservaEntradaId && solicitud.id === reservaEntradaId);
    const esActividadCerrada = filtroActividad !== 'proximas'
      || solicitud.estado === 'cancelada'
      || solicitud.estado === 'rechazada'
      || actividadPasada(actividad);
    return (
      <Animated.View
        ref={esEntradaAnimada ? tarjetaEntradaRef : undefined}
        onLayout={esEntradaAnimada ? medirTarjetaEntrada : undefined}
        pointerEvents={esEntradaAnimada && !cascadaEntradaActiva ? 'none' : 'auto'}
        style={esEntradaAnimada ? {
          opacity: idEntradaReservaPreparada === reservaEntradaId
            ? morphTarjeta.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 1, 1] })
            : 0,
          transform: [
            { translateY: morphTarjeta.interpolate({ inputRange: [0, 0.82, 1], outputRange: [-46, 6, 0] }) },
            { scale: morphTarjeta.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0.93, 1.015, 1] }) },
          ],
        } : undefined}
      >
        <ReservaSolicitadaCard
          solicitud={solicitud}
          viaje={detallesViajes[solicitud.viaje_id]}
          etiquetaEstadoTemporal={etiquetaEstadoTemporal}
          estadoVisualTemporal={estadoVisualTemporal}
          ocultarResumenEstado={ocultarResumenEstado}
          destacada={destacada}
          mostrarPuntoEncuentro={mostrarPuntoEncuentro}
          onAbrirPerfilPublico={onAbrirPerfilPublico}
          onCompartirPdf={() => onCompartirPdf(solicitud)}
          onEnviarMensaje={onAbrirChatDeViaje
            ? () => onAbrirChatDeViaje(
              solicitud.viaje_id,
              solicitud.conductor_nombre || detallesViajes[solicitud.viaje_id]?.conductor_nombre || undefined,
            )
            : undefined}
          onCancelar={['pendiente', 'aceptada'].includes(solicitud.estado) && !ocultarResumenEstado
            ? () => onCancelarSolicitud(solicitud)
            : undefined}
          onEditar={solicitud.estado === 'pendiente' && !ocultarResumenEstado ? () => onEditarSolicitud(solicitud) : undefined}
          onResponderPropuesta={ocultarResumenEstado ? undefined : body => onResponderPropuesta(solicitud, body)}
          animarContenidoEntrada={esEntradaAnimada}
          iniciarCascadaEntrada={esEntradaAnimada && cascadaEntradaActiva}
          reducirMovimiento={reducirMovimiento !== false || esActividadCerrada}
        />
      </Animated.View>
    );
  }

  return (
    <PaqueteCard
      paquete={actividad.paquete}
      onCancelar={cancelarPaquete}
      onPagarSena={pagarSena}
      onActualizarSena={verificarSena}
      pagandoSena={paquetesProcesando.has(actividad.paquete.id)}
    />
  );
});
