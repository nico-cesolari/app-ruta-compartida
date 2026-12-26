// Archivo: mobile/src/presentation/components/inicio/FormularioRutaCompartido.tsx
/** Campos de ruta reutilizados por Buscar viajes y Alertas de viaje. */
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { Animated, Text } from 'react-native';
import type { LocalidadArgentina } from '../../../modules/localidades';
import type { SeleccionFechas } from '../CalendarPicker';
import { TarjetaRuta } from '../TarjetaRuta';
import { CamposOrigenDestinoInicio } from './CamposOrigenDestinoInicio';
import { FechaYPasajerosInicio } from './FechaYPasajerosInicio';
import { styles } from '../../styles/PantallaInicio.styles';
import { busqueda } from '../../styles/BusquedaPasajero.styles';

export interface PropsFormularioRutaCompartido {
  ruta: {
    origenSeleccionado: LocalidadArgentina | null;
    destinoSeleccionado: LocalidadArgentina | null;
    rutaRechazada: boolean;
    origenConfirmadoAnimado: boolean;
    destinoConfirmadoAnimado: boolean;
    desplazamientoRechazoRuta: Animated.Value;
    animacionOrigenRuta: Animated.Value;
    animacionDestinoRuta: Animated.Value;
  };
  animacion: {
    progresoContornoOrigen: Animated.Value;
    progresoRellenoOrigen: Animated.Value;
    progresoFlujoRuta: Animated.Value;
    progresoContornoDestino: Animated.Value;
    progresoRellenoDestino: Animated.Value;
    progresoAlturaRuta: Animated.Value;
    alturaFlujoRuta: number;
    setAlturaFlujoRuta: (altura: number) => void;
    progresoDestinoActivado: Animated.Value;
    progresoConfirmacionOrigen: Animated.Value;
    progresoConfirmacionDestino: Animated.Value;
    intercambio: Animated.Value;
  };
  fecha: {
    fecha: string;
    fechaManual: boolean;
    desde: string;
    hasta: string;
    calendarResetKey: number;
    solicitudAbrirCalendario: number;
    onChange: (seleccion: SeleccionFechas) => void;
  };
  pasajeros: {
    cantidad: string;
    onChange: Dispatch<SetStateAction<string>>;
  };
  usandoUbicacion: boolean;
  onUsarUbicacionActual: () => void;
  onEditarOrigen: () => void;
  onEditarDestino: () => void;
  onIntercambiar: () => void;
  mostrarUbicacionRapida?: boolean;
  permitirRangoFecha?: boolean;
  varianteFechaPasajeros?: 'busqueda' | 'alerta';
  mostrarHorario?: boolean;
  mostrarEvento?: boolean;
  contenidoHorario?: ReactNode;
  contenidoEvento?: ReactNode;
  contenidoAcciones?: ReactNode;
}

/**
 * Mantiene el mismo orden, jerarquía y estilos del formulario de búsqueda.
 * Horario, evento y acciones se inyectan desde la pantalla que lo reutiliza.
 */
export function FormularioRutaCompartido({
  ruta,
  animacion,
  fecha,
  pasajeros,
  usandoUbicacion,
  onUsarUbicacionActual,
  onEditarOrigen,
  onEditarDestino,
  onIntercambiar,
  mostrarUbicacionRapida = true,
  permitirRangoFecha = true,
  varianteFechaPasajeros,
  mostrarHorario = false,
  mostrarEvento = false,
  contenidoHorario,
  contenidoEvento,
  contenidoAcciones,
}: PropsFormularioRutaCompartido) {
  const {
    origenSeleccionado,
    destinoSeleccionado,
    rutaRechazada,
    origenConfirmadoAnimado,
    destinoConfirmadoAnimado,
    desplazamientoRechazoRuta,
    animacionOrigenRuta,
    animacionDestinoRuta,
  } = ruta;

  const {
    progresoContornoOrigen,
    progresoRellenoOrigen,
    progresoFlujoRuta,
    progresoContornoDestino,
    progresoRellenoDestino,
    progresoAlturaRuta,
    alturaFlujoRuta,
    setAlturaFlujoRuta,
    progresoDestinoActivado,
    progresoConfirmacionOrigen,
    progresoConfirmacionDestino,
    intercambio,
  } = animacion;

  const contenidoFechaPasajeros = (
    <FechaYPasajerosInicio
      fecha={fecha.fecha}
      fechaManual={fecha.fechaManual}
      desde={fecha.desde}
      hasta={fecha.hasta}
      calendarResetKey={fecha.calendarResetKey}
      solicitudAbrirCalendario={fecha.solicitudAbrirCalendario}
      onChangeFecha={fecha.onChange}
      permitirRango={permitirRangoFecha}
      pasajeros={pasajeros.cantidad}
      onChangePasajeros={pasajeros.onChange}
      variante={varianteFechaPasajeros}
    />
  );

  return (
    <Animated.View
      style={{
        width: '100%',
        transform: [{ translateX: desplazamientoRechazoRuta }],
      }}
    >
      <TarjetaRuta
        rechazada={rutaRechazada}
        sinMargenInferior={varianteFechaPasajeros === 'busqueda'}
        estilo={varianteFechaPasajeros === 'busqueda' ? busqueda.tarjetaRuta : undefined}
        entradaSinRebote={varianteFechaPasajeros === 'busqueda'}
      >
        {origenConfirmadoAnimado && origenSeleccionado && !destinoSeleccionado ? (
          <Text accessibilityLiveRegion="polite" style={styles.anuncioOrigen}>
            Origen elegido: {origenSeleccionado.nombre}. Ahora elegí el destino
          </Text>
        ) : null}

        <CamposOrigenDestinoInicio
          origen={origenSeleccionado}
          destino={destinoSeleccionado}
          rechazada={rutaRechazada}
          origenConfirmado={origenConfirmadoAnimado}
          destinoConfirmado={destinoConfirmadoAnimado}
          animacionOrigen={animacionOrigenRuta}
          animacionDestino={animacionDestinoRuta}
          progresoContornoOrigen={progresoContornoOrigen}
          progresoRellenoOrigen={progresoRellenoOrigen}
          progresoFlujoRuta={progresoFlujoRuta}
          progresoContornoDestino={progresoContornoDestino}
          progresoRellenoDestino={progresoRellenoDestino}
          progresoAlturaRuta={progresoAlturaRuta}
          alturaFlujoRuta={alturaFlujoRuta}
          setAlturaFlujoRuta={setAlturaFlujoRuta}
          progresoDestinoActivado={progresoDestinoActivado}
          progresoConfirmacionOrigen={progresoConfirmacionOrigen}
          progresoConfirmacionDestino={progresoConfirmacionDestino}
          animacionIntercambio={intercambio}
          usandoUbicacion={usandoUbicacion}
          onUsarUbicacionActual={onUsarUbicacionActual}
          onEditarOrigen={onEditarOrigen}
          onEditarDestino={onEditarDestino}
          onIntercambiar={onIntercambiar}
          mostrarUbicacionRapida={mostrarUbicacionRapida}
          disenoBusqueda={varianteFechaPasajeros === 'busqueda'}
        />

        {varianteFechaPasajeros !== 'busqueda'
          ? contenidoFechaPasajeros
          : null}
      </TarjetaRuta>

      {varianteFechaPasajeros === 'busqueda'
        ? contenidoFechaPasajeros
        : null}

      {mostrarHorario ? contenidoHorario : null}
      {mostrarEvento ? contenidoEvento : null}
      {contenidoAcciones}
    </Animated.View>
  );
}