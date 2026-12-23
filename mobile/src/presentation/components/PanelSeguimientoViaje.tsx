// Archivo: mobile/src/presentation/components/PanelSeguimientoViaje.tsx
/**
 * Presenta la hoja inferior del seguimiento: estado, conductor, paradas y acciones.
 * El estado del viaje llega preparado; los servicios y la navegación siguen en el padre.
 */
import React from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import ReanimatedAnimated from 'react-native-reanimated';
import type {
  ParadaViajeDto,
  SeguimientoViajeDto,
  ViajeDto,
} from '../../data/datasources/ViajesApi';
import type { PermisoSeguimientoFondo } from '../../core/location/SeguimientoViajeTask';
import { colors } from '../../core/theme/theme';
import { BotonAccion } from './BotonAccion';
import { Icono } from './Icono';
import { ListaParadas } from './ListaParadas';
import { ResumenConductorSeguimiento } from './ResumenConductorSeguimiento';
import { formatoDistancia, formatoEta, horaSalida } from '../utils/FormatearDatosSeguimiento';
import { styles } from '../styles/PantallaSeguimientoViaje.styles';

interface Props {
  viajeId: string;
  viaje: ViajeDto;
  seguimiento: SeguimientoViajeDto | null;
  modo: 'conductor' | 'pasajero';
  ahora: number;
  activo: boolean;
  permitirFinalizarSinSeguimiento?: boolean;
  accionando: boolean;
  cobroVisible: boolean;
  sheetExpandido: boolean;
  sheetOffset: Animated.Value;
  panResponder: ReturnType<typeof PanResponder.create>;
  permisoFondo: PermisoSeguimientoFondo | null;
  fuenteRecta: boolean;
  paradas: ParadaViajeDto[];
  guardandoParada: boolean;
  nuevaParada: string;
  onAlternarExpandido: () => void;
  onIniciar: () => void;
  onFinalizar: () => void;
  onAbrirChat?: (viajeId: string) => void;
  onAbrirPerfilPublico?: (usuarioId: string) => void;
  onCambiarNuevaParada: (valor: string) => void;
  onAgregarParada: () => void;
  onActualizarParada: (parada: ParadaViajeDto) => void;
  onQuitarParada: (parada: ParadaViajeDto) => void;
  onGenerarQr: () => void;
}

/** Renderiza el panel sin acceder a APIs ni manejar el ciclo del GPS. */
export function PanelSeguimientoViaje({
  viajeId,
  viaje,
  seguimiento,
  modo,
  ahora,
  activo,
  permitirFinalizarSinSeguimiento = false,
  accionando,
  cobroVisible,
  sheetExpandido,
  sheetOffset,
  panResponder,
  permisoFondo,
  fuenteRecta,
  paradas,
  guardandoParada,
  nuevaParada,
  onAlternarExpandido,
  onIniciar,
  onFinalizar,
  onAbrirChat,
  onAbrirPerfilPublico,
  onCambiarNuevaParada,
  onAgregarParada,
  onActualizarParada,
  onQuitarParada,
  onGenerarQr,
}: Props) {
  const fechaSalida = new Date(viaje.fecha_salida || viaje.fecha_salida_local || '');
  const salidaFutura = Number.isFinite(fechaSalida.getTime()) && fechaSalida.getTime() > ahora;
  const minutosTexto = seguimiento?.eta_segundos != null && Number.isFinite(seguimiento.eta_segundos)
    ? formatoEta(seguimiento.eta_segundos)
    : null;
  const llegadaDisponible = activo && minutosTexto !== null;
  const llego = activo
    && seguimiento?.distancia_restante_m != null
    && seguimiento.distancia_restante_m <= 60
    && (seguimiento.velocidad == null || seguimiento.velocidad < 1.5);
  const destinoCorto = (viaje.destino || 'Destino').split(',')[0].trim();
  const tituloPanel = viaje.estado === 'finalizado'
    ? 'Viaje finalizado'
    : permitirFinalizarSinSeguimiento && !activo
      ? 'Viaje confirmado'
      : llego
      ? 'Llegaste al destino'
      : llegadaDisponible
        ? 'Llega en ' + minutosTexto
        : salidaFutura
          ? 'Sale a las ' + horaSalida(viaje)
          : activo
            ? 'En camino'
            : 'Seguimiento del viaje';
  const subtituloPanel = modo === 'conductor'
    ? (permitirFinalizarSinSeguimiento && !activo
      ? 'Hay pasajeros confirmados · podés finalizar el viaje'
      : activo ? 'Compartiendo ubicación con pasajeros' : 'Iniciá el recorrido para compartir GPS')
    : null;
  return (
    <Animated.View
      pointerEvents={cobroVisible ? 'none' : 'auto'}
      accessibilityElementsHidden={cobroVisible}
      importantForAccessibility={cobroVisible ? 'no-hide-descendants' : 'auto'}
      style={[
        styles.bottomSheetHost,
        { transform: [{ translateY: sheetOffset }], opacity: cobroVisible ? 0 : 1 },
      ]}
    >
      <ReanimatedAnimated.View style={styles.bottomSheet}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={sheetExpandido ? 'Contraer detalles del viaje' : 'Expandir detalles del viaje'}
          onPress={onAlternarExpandido}
          style={styles.areaTirador}
          {...panResponder.panHandlers}
        >
          <View style={styles.tirador} />
          <View style={styles.cabeceraPanel}>
            <View style={styles.titulosPanel}>
              <Text style={styles.tituloLlegada} numberOfLines={1}>{tituloPanel}</Text>
              {subtituloPanel ? (
                <Text style={styles.subtituloLlegada} numberOfLines={1}>{subtituloPanel}</Text>
              ) : null}
            </View>
            <View style={styles.iconoEstadoPanel}>
              <Icono
                nombre={llego ? 'check-circle' : 'navigation'}
                tamano={20}
                color={llego ? colors.success : colors.primaryAction}
              />
            </View>
          </View>
        </Pressable>

        <View style={styles.filaPanelCompacto}>
          <View style={styles.datosDestinoCompactos}>
            <Text style={styles.labelDestinoCompacto}>DESTINO</Text>
            <Text style={styles.valorDestinoCompacto} numberOfLines={1}>{destinoCorto}</Text>
            {activo && seguimiento?.distancia_restante_m != null ? (
              <Text style={styles.distanciaCompacta}>
                {formatoDistancia(seguimiento.distancia_restante_m)} restantes
              </Text>
            ) : null}
            {!activo && salidaFutura ? (
              <Text style={styles.distanciaCompacta}>
                {fechaSalida.toLocaleDateString('es-AR', {
                  weekday: 'short',
                  day: '2-digit',
                  month: 'short',
                }).replace(/[.,]/g, '')}
                {' · '}{horaSalida(viaje)}
              </Text>
            ) : null}
          </View>
          {modo === 'conductor' ? (
            viaje.estado !== 'finalizado' ? (
              (activo || permitirFinalizarSinSeguimiento) ? (
                <BotonAccion
                  label={permitirFinalizarSinSeguimiento && !activo ? "Finalizar viaje" : "Finalizar"}
                  onPress={onFinalizar}
                  variante="peligro"
                  cargando={accionando}
                  leadingIcon={<Icono nombre="check-circle" tamano={17} color={colors.danger} />}
                  style={[styles.botonAccionPanel, styles.botonFinalizarPanel]}
                  labelStyle={styles.botonAccionTexto}
                />
              ) : (
                <BotonAccion
                  label="Iniciar viaje"
                  onPress={onIniciar}
                  variante="principal"
                  cargando={accionando}
                  leadingIcon={<Icono nombre="navigation" tamano={17} color={colors.onPrimary} />}
                  style={styles.botonAccionPanel}
                  labelStyle={styles.botonAccionTexto}
                />
              )
            ) : (
              <View style={styles.finalizadoChip}>
                <Text style={styles.finalizadoTexto}>Finalizado</Text>
              </View>
            )
          ) : onAbrirChat ? (
            <BotonAccion
              label="Mensaje"
              onPress={() => onAbrirChat(viajeId)}
              variante="secundario"
              leadingIcon={<Icono nombre="message-circle" tamano={18} color={colors.primaryDark} />}
              style={styles.botonMensajePanel}
              labelStyle={styles.botonAccionTexto}
            />
          ) : null}
        </View>

        {sheetExpandido ? (
          <ScrollView style={styles.detalleExpandido} showsVerticalScrollIndicator={false}>
            <View style={styles.separadorPanel} />
            <ResumenConductorSeguimiento
              viaje={viaje}
              onAbrirPerfilPublico={onAbrirPerfilPublico}
            />

            <View style={styles.estadoDetalle}>
              <View style={[styles.puntoEstadoDetalle, activo ? styles.puntoEstadoDetalleActivo : null]} />
              <Text style={styles.estadoDetalleTexto}>
                {viaje.estado === 'finalizado'
                  ? 'Recorrido finalizado'
                  : llego
                    ? 'Llegó al destino'
                    : activo
                      ? 'En camino'
                      : salidaFutura
                        ? 'Todavía no salió'
                        : 'Esperando inicio del seguimiento'}
              </Text>
            </View>

            <ListaParadas
              paradas={paradas}
              puedeEditar={
                modo === 'conductor'
                && viaje.estado !== 'finalizado'
                && viaje.estado !== 'cancelado'
                && !seguimiento?.finalizado
              }
              guardando={guardandoParada}
              nuevaParada={nuevaParada}
              onCambiarNuevaParada={onCambiarNuevaParada}
              onAgregar={onAgregarParada}
              onActualizar={onActualizarParada}
              onQuitar={onQuitarParada}
              mostrarAyudaConductor={modo === 'conductor' && !activo && viaje.estado !== 'finalizado'}
            />
            {seguimiento?.actualizado ? (
              <Text style={styles.ultimaActualizacion}>
                Última ubicación: {new Date(seguimiento.actualizado).toLocaleTimeString('es-AR')}
              </Text>
            ) : null}
            {activo && fuenteRecta ? (
              <Text style={styles.avisoEta}>
                Estimación aproximada según la distancia al destino.
              </Text>
            ) : null}
            {modo === 'pasajero' && onAbrirChat ? (
              <BotonAccion
                label="Abrir chat con el conductor"
                onPress={() => onAbrirChat(viaje.id)}
                variante="principal"
                leadingIcon={<Icono nombre="message-circle" tamano={18} color={colors.onPrimary} />}
                style={styles.botonChatExpandido}
                labelStyle={styles.botonAccionTexto}
              />
            ) : null}
            {modo === 'conductor' ? (
              <View style={styles.accionesConductorExpandido}>
                {activo && permisoFondo && permisoFondo !== 'activo' ? (
                  <Text style={styles.avisoPermisoFondo}>
                    {permisoFondo === 'expo-go'
                      ? 'La ubicación se comparte mientras mantengas abierta esta pantalla.'
                      : 'La ubicación se comparte mientras esta pantalla permanezca abierta.'}
                  </Text>
                ) : null}
                <BotonAccion
                  label={accionando ? 'Generando QR…' : viaje.estado === 'finalizado' ? 'Volver a generar QR' : 'Generar QR de cobro'}
                  onPress={onGenerarQr}
                  variante="contorno"
                  disabled={cobroVisible || accionando}
                  cargando={accionando}
                  leadingIcon={<Icono nombre="grid" tamano={17} color={colors.mapTextMuted} />}
                  style={styles.botonQrPanel}
                  labelStyle={styles.botonQrTexto}
                />
                <Text style={styles.notaCobro}>
                  El QR usa tu link HTTPS de Mercado Pago guardado en Perfil → Métodos de cobro. Una transferencia bancaria no genera este QR.
                </Text>
              </View>
            ) : null}
          </ScrollView>
        ) : null}
      </ReanimatedAnimated.View>
    </Animated.View>
  );
}
