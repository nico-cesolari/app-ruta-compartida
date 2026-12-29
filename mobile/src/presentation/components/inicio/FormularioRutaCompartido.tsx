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

const accionVacia = () => undefined;

export interface PropsFormularioRutaCompartido {
  ruta?: {
    origenSeleccionado: LocalidadArgentina | null;
    destinoSeleccionado: LocalidadArgentina | null;
    rutaRechazada: boolean;
    origenConfirmadoAnimado: boolean;
    destinoConfirmadoAnimado: boolean;
    desplazamientoRechazoRuta: Animated.Value;
    animacionOrigenRuta: Animated.Value;
    animacionDestinoRuta: Animated.Value;
  };
  animacion?: {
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
  pasajeros?: {
    cantidad: string;
    onChange: Dispatch<SetStateAction<string>>;
  };
  usandoUbicacion: boolean;
  onUsarUbicacionActual?: () => void;
  onEditarOrigen?: () => void;
  onEditarDestino?: () => void;
  onIntercambiar: () => void;
  errorOrigen?: string;
  errorDestino?: string;
  mostrarUbicacionRapida?: boolean;
  permitirRangoFecha?: boolean;
  varianteFechaPasajeros?: 'busqueda' | 'alerta' | 'publicacion';
  mostrarFecha?: boolean;
  mostrarHorario?: boolean;
  mostrarEvento?: boolean;
  contenidoHorario?: ReactNode;
  /** Permite conservar campos específicos (por ejemplo, eventos) dentro de la tarjeta compartida. */
  contenidoCamposRuta?: ReactNode;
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
  errorOrigen,
  errorDestino,
  mostrarUbicacionRapida = true,
  permitirRangoFecha = true,
  varianteFechaPasajeros,
  mostrarFecha = true,
  mostrarHorario = false,
  mostrarEvento = false,
  contenidoHorario,
  contenidoCamposRuta,
  contenidoEvento,
  contenidoAcciones,
}: PropsFormularioRutaCompartido) {
  const disenoRutaCompartido = varianteFechaPasajeros === 'busqueda'
    || varianteFechaPasajeros === 'publicacion';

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
      pasajeros={pasajeros?.cantidad ?? '1'}
      onChangePasajeros={pasajeros?.onChange ?? accionVacia}
      variante={varianteFechaPasajeros}
    />
  );

  return (
    <Animated.View
      style={{
        width: '100%',
        transform: [{ translateX: ruta?.desplazamientoRechazoRuta ?? 0 }],
      }}
    >
      <TarjetaRuta
        rechazada={ruta?.rutaRechazada ?? false}
        sinMargenInferior={disenoRutaCompartido}
        estilo={disenoRutaCompartido ? busqueda.tarjetaRuta : undefined}
        entradaSinRebote={disenoRutaCompartido}
      >
        {contenidoCamposRuta !== undefined ? (
          contenidoCamposRuta
        ) : (
          <>
            {ruta && ruta.origenSeleccionado && ruta.origenConfirmadoAnimado && !ruta.destinoSeleccionado ? (
              <Text accessibilityLiveRegion="polite" style={styles.anuncioOrigen}>
                Origen elegido: {ruta.origenSeleccionado.nombre}. Ahora elegí el destino
              </Text>
            ) : null}
            {ruta && animacion ? (
              <CamposOrigenDestinoInicio
                origen={ruta.origenSeleccionado}
                destino={ruta.destinoSeleccionado}
                errorOrigen={errorOrigen}
                errorDestino={errorDestino}
                rechazada={ruta.rutaRechazada}
                origenConfirmado={ruta.origenConfirmadoAnimado}
                destinoConfirmado={ruta.destinoConfirmadoAnimado}
                animacionOrigen={ruta.animacionOrigenRuta}
                animacionDestino={ruta.animacionDestinoRuta}
                progresoContornoOrigen={animacion.progresoContornoOrigen}
                progresoRellenoOrigen={animacion.progresoRellenoOrigen}
                progresoFlujoRuta={animacion.progresoFlujoRuta}
                progresoContornoDestino={animacion.progresoContornoDestino}
                progresoRellenoDestino={animacion.progresoRellenoDestino}
                progresoAlturaRuta={animacion.progresoAlturaRuta}
                alturaFlujoRuta={animacion.alturaFlujoRuta}
                setAlturaFlujoRuta={animacion.setAlturaFlujoRuta}
                progresoDestinoActivado={animacion.progresoDestinoActivado}
                progresoConfirmacionOrigen={animacion.progresoConfirmacionOrigen}
                progresoConfirmacionDestino={animacion.progresoConfirmacionDestino}
                animacionIntercambio={animacion.intercambio}
                usandoUbicacion={usandoUbicacion}
                onUsarUbicacionActual={onUsarUbicacionActual ?? accionVacia}
                onEditarOrigen={onEditarOrigen ?? accionVacia}
                onEditarDestino={onEditarDestino ?? accionVacia}
                onIntercambiar={onIntercambiar}
                mostrarUbicacionRapida={mostrarUbicacionRapida}
                disenoBusqueda={disenoRutaCompartido}
              />
            ) : null}
          </>
        )}

        {!disenoRutaCompartido && mostrarFecha ? contenidoFechaPasajeros : null}
      </TarjetaRuta>

      {disenoRutaCompartido && mostrarFecha ? contenidoFechaPasajeros : null}

      {mostrarHorario ? contenidoHorario : null}
      {mostrarEvento ? contenidoEvento : null}
      {contenidoAcciones}
    </Animated.View>
  );
}