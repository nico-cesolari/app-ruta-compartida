// Archivo: mobile/src/presentation/screens/PantallaReservaConfirmada.tsx
/** Presenta la confirmación de una solicitud de reserva y su transición visual. */
// Pantalla de resultado de una solicitud de reserva, con datos del viaje y animación accesible.
import React, { useRef, useState } from 'react';
import {
  Animated,
  useWindowDimensions,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Ride } from '../../domain/entities/Ride';
import type { SolicitudCreada, EstadoSolicitudReserva } from '../../modules/reservas';
import { localidadVisible } from '../../core/utils/localidad';
import { reservationColors as c, spacing } from '../../core/theme/theme';
import {
  CalendarTile,
  DriverRow,
  FlyingTokenTransition,
  horaDeSalida,
  PaymentRow,
  StatusTracker,
} from '../components/ComponentesReserva';
import type { PuntoAnimacion } from '../components/ComponentesReserva';
import { DestellosExito } from '../components/DestellosExito';
import { PanelSuperficie } from '../components/PanelSuperficie';
import { BotonAccion } from '../components/BotonAccion';
import { EscenaAtardecer } from '../components/EscenaAtardecer';
import { useAnimacionReservaConfirmada } from '../hooks/useAnimacionReservaConfirmada';
import { prepararDatosResumenReservaConfirmada, revisarRuta } from '../utils/ReservaConfirmada.utils';
import { styles } from '../styles/ReservaConfirmada.styles';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

interface Props {
  viaje: Ride;
  asientos: number;
  estadoSolicitud: EstadoSolicitudReserva;
  solicitud?: SolicitudCreada;
  onAbrirPerfilPublico?: (usuarioId: string) => void;
  onVerMisReservas: (origen?: PuntoAnimacion) => void;
}

export function ReservaConfirmadaScreen({
  viaje,
  asientos,
  estadoSolicitud,
  solicitud,
  onAbrirPerfilPublico,
  onVerMisReservas,
}: Props) {
  const insets = useSafeAreaInsets();
  const { height: altoPantalla } = useWindowDimensions();
  const pantallaCompacta = altoPantalla < 900;
  const altoEscena = altoPantalla < 700 ? 100 : altoPantalla < 790 ? 130 : altoPantalla < 900 ? 156 : 190;
  const escalaEscena = altoEscena / 200;
  const [ancho, setAncho] = useState(360);
  // X del auto en el sistema de coordenadas de la escena: compensa la escala
  // y el margen exterior para frenar con el centro del vehículo en el centro de pantalla.
  const xFrenadoAuto = ((ancho / 2 + 18) / escalaEscena) - 43;
  const animacion = useAnimacionReservaConfirmada({
    ancho,
    escalaEscena,
    xFrenadoAuto,
  });
  const {
    reducirMovimiento,
    intro,
    introSalteada,
    mostrarIndicioSaltar,
    tarjetaVisible,
    destellosActivos,
    vueloActivo,
    pagoAnimado,
    origenVuelo,
    destinoVuelo,
    raizRef,
    cocheRef,
    tarjetaRef,
    posicionAuto,
    scrollPaisaje,
    morphTarjeta,
    progresoRuedas,
    opacidadTitulo,
    progresoAnillo,
    progresoRelleno,
    progresoCheck,
    opacidadConductor,
    opacidadPago,
    opacidadSeguimiento,
    brilloTarjeta,
    alLlegarToken,
    tocarPantalla,
  } = animacion;
  const {
    fechaSalida,
    nombreConductor,
    subtituloConductor,
    puntoYDuracion,
    cantidadFinal,
    total,
  } = prepararDatosResumenReservaConfirmada(viaje, asientos, solicitud);
  const trazoAnillo = progresoAnillo.interpolate({ inputRange: [0, 1], outputRange: [126, 0] });
  const trazoCheck = progresoCheck.interpolate({ inputRange: [0, 1], outputRange: [30, 0] });

  const navegacionMisReservasRef = useRef(false);
  const abrirMisReservas = () => {
    if (navegacionMisReservasRef.current) return;
    navegacionMisReservasRef.current = true;

    const tarjeta = tarjetaRef.current;
    if (!tarjeta) {
      onVerMisReservas();
      return;
    }

    tarjeta.measureInWindow((x, y, anchoTarjeta, altoTarjeta) => {
      const medidasValidas = [x, y, anchoTarjeta, altoTarjeta].every(Number.isFinite)
        && anchoTarjeta > 0
        && altoTarjeta > 0;
      onVerMisReservas(medidasValidas
        ? { x: x + anchoTarjeta / 2, y: y + altoTarjeta / 2 }
        : undefined);
    });
  };
  const opacityContent = (valor: Animated.Value) => ({
    opacity: valor,
    transform: [{ translateY: valor.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
  });
  const totalEtiquetas = [
    { titulo: 'Viaje', valor: `${localidadVisible(revisarRuta(viaje.origen))} → ${localidadVisible(revisarRuta(viaje.destino))}` },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View
        ref={raizRef}
        style={[styles.raiz, { paddingBottom: insets.bottom + spacing.sm }]}
        onLayout={evento => setAncho(actual => Math.abs(actual - evento.nativeEvent.layout.width) < 0.5 ? actual : evento.nativeEvent.layout.width)}
        onTouchStart={tocarPantalla}
      >
        <Animated.ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.contenido, pantallaCompacta && styles.contenidoCompacto]}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <EscenaAtardecer ancho={ancho} altoEscena={altoEscena} compacto={pantallaCompacta} xAuto={posicionAuto} scroll={scrollPaisaje} cocheRef={cocheRef} ruedas={progresoRuedas} />
          <Animated.View style={[styles.encabezado, pantallaCompacta && styles.encabezadoCompacto, opacityContent(opacidadTitulo)]}>
            <View style={styles.checkMarco}>
              <DestellosExito activa={destellosActivos} reducirMovimiento={reducirMovimiento !== false} />
              <Animated.View style={[styles.checkRelleno, { transform: [{ scale: progresoRelleno }] }]} />
              <Svg width={44} height={44} viewBox="0 0 44 44" style={[StyleSheet.absoluteFill, { zIndex: 2 }]}>
                <AnimatedCircle cx={22} cy={22} r={20} fill="none" stroke={c.ok} strokeWidth={3} strokeDasharray="126" strokeDashoffset={trazoAnillo} />
                <AnimatedPath d="M13.5 22.5 19.5 28.5 31 15.5" fill="none" stroke="#FFFFFF" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="30" strokeDashoffset={trazoCheck} />
              </Svg>
            </View>
            <Text style={styles.titulo}>Solicitud enviada</Text>
          </Animated.View>

          <Animated.View
            ref={tarjetaRef}
            style={{
              opacity: morphTarjeta.interpolate({ inputRange: [0, 0.16, 1], outputRange: [0, 1, 1] }),
              transform: [{ scale: morphTarjeta.interpolate({ inputRange: [0, 0.16, 0.74, 1], outputRange: [0.14, 0.5, 1.025, 1] }) }],
            }}
            pointerEvents={tarjetaVisible ? 'auto' : 'none'}
          >
            <PanelSuperficie densidad={pantallaCompacta ? 'compacta' : 'normal'} recortarContenido>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.brilloTarjeta,
                { transform: [{ translateX: brilloTarjeta.interpolate({ inputRange: [0, 1], outputRange: [-ancho, ancho + 80] }) }] },
              ]}
            />
            <View style={[styles.chipsSuperior, pantallaCompacta && styles.chipsSuperiorCompactos]}>
              <Text style={styles.chip}>{cantidadFinal} {cantidadFinal === 1 ? 'asiento' : 'asientos'}</Text>
            </View>
            <View style={[styles.salidaFila, pantallaCompacta && styles.salidaFilaCompacta]}>
              <CalendarTile fecha={fechaSalida} compact={pantallaCompacta} reducirMovimiento={Boolean(reducirMovimiento) || !tarjetaVisible || introSalteada} />
              <View style={styles.salidaDatos}>
                <Text style={[styles.hora, pantallaCompacta && styles.horaCompacta]}>{horaDeSalida(fechaSalida)}</Text>
                <Text style={[styles.ruta, pantallaCompacta && styles.rutaCompacta]} numberOfLines={2}>{localidadVisible(revisarRuta(viaje.origen))} <Text style={styles.flecha}>→</Text> {localidadVisible(revisarRuta(viaje.destino))}</Text>
                <Text style={[styles.encuentro, pantallaCompacta && styles.encuentroCompacto]} numberOfLines={2}>{puntoYDuracion}</Text>
              </View>
            </View>
            <Animated.View style={[styles.conductorBloque, pantallaCompacta && styles.conductorBloqueCompacto, opacityContent(opacidadConductor)]}>
              <DriverRow
                nombre={nombreConductor}
                foto={viaje.conductorFoto}
                viajes={viaje.conductorViajes}
                valoracion={viaje.valoracion}
                subtitulo={subtituloConductor || undefined}
                verificado={Boolean(viaje.conductorVerificado)}
                usuarioId={viaje.conductorId}
                onAbrirPerfil={onAbrirPerfilPublico}
                compacto={pantallaCompacta}
              />
            </Animated.View>
            <View style={[styles.perforacion, pantallaCompacta && styles.perforacionCompacta]}><View style={[styles.muescaTicket, styles.muescaTicketIzquierda]} /><View style={[styles.muescaTicket, styles.muescaTicketDerecha]} /></View>
            <Animated.View style={opacityContent(opacidadPago)}>
              <PaymentRow amount={total} method={solicitud?.metodo_pago ?? viaje.metodoPago} compacto={pantallaCompacta} monedaCodigo={viaje.monedaCodigo} monedaDecimales={viaje.monedaDecimales} />
            </Animated.View>
            </PanelSuperficie>
          </Animated.View>

          <Animated.View style={[pantallaCompacta && styles.seguimientoCompacto, opacityContent(opacidadSeguimiento)]}>
            <StatusTracker
              estado={estadoSolicitud}
              reducirMovimiento={reducirMovimiento !== false}
              compacto={pantallaCompacta}
              activarAnimacion={pagoAnimado}
            />
          </Animated.View>
          <View style={styles.datosAccesibles} accessible accessibilityLabel={totalEtiquetas.map(item => `${item.titulo}: ${item.valor}`).join('. ')} />
        </Animated.ScrollView>

        {intro && mostrarIndicioSaltar && !introSalteada ? (
          <View pointerEvents="none" accessible accessibilityLabel="Tocá en cualquier parte para saltar la animación" style={styles.indicioSaltar}>
            <Text style={styles.indicioSaltarTexto}>Tocá para saltar</Text>
          </View>
        ) : null}
        <View style={styles.pie}>
          <BotonAccion
            label="Ver mis reservas"
            onPress={abrirMisReservas}
            trailingIcon={(
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <Path d="M5 12h14M13 6l6 6-6 6" stroke="#FFFFFF" strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            )}
          />
        </View>

        <FlyingTokenTransition
          activa={vueloActivo}
          origen={origenVuelo}
          destino={destinoVuelo}
          reducirMovimiento={Boolean(reducirMovimiento)}
          onArribo={alLlegarToken}
        />
      </View>
    </SafeAreaView>
  );
}
