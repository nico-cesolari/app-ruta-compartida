// Archivo: mobile/src/presentation/components/inicio/FormularioRutaInicio.tsx
/**
 * Responsabilidad: presenta el formulario de ruta y criterios de búsqueda.
 * Las acciones y animaciones se inyectan desde la pantalla coordinadora.
 */
import type { Dispatch, SetStateAction } from 'react';
import { Animated, Text, View } from 'react-native';
import type { Evento } from '../../../modules/eventos';
import type { LocalidadArgentina } from '../../../modules/localidades';
import type { FranjaHorarioSalida, TipoVehiculoFiltro } from '../../../modules/viajes';
import type { SeleccionFechas } from '../CalendarPicker';
import { TarjetaRuta } from '../TarjetaRuta';
import { CamposOrigenDestinoInicio } from './CamposOrigenDestinoInicio';
import { FechaYPasajerosInicio } from './FechaYPasajerosInicio';
import { FiltrosExtraBusqueda } from './FiltrosExtraBusqueda';
import { styles } from '../../styles/PantallaInicio.styles';

interface Props {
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
  filtros: {
    masFiltros: boolean;
    reducirMovimiento: boolean | null;
    eventos: Evento[];
    evento: string;
    setEvento: Dispatch<SetStateAction<string>>;
    eventoElegido: Evento | null;
    setEventoElegido: Dispatch<SetStateAction<Evento | null>>;
    precioMaximo: string;
    setPrecioMaximo: Dispatch<SetStateAction<string>>;
    franjaHorario: FranjaHorarioSalida | '';
    setFranjaHorario: Dispatch<SetStateAction<FranjaHorarioSalida | ''>>;
    tipoVehiculo: TipoVehiculoFiltro | '';
    setTipoVehiculo: Dispatch<SetStateAction<TipoVehiculoFiltro | ''>>;
    aceptaMascotas: boolean;
    setAceptaMascotas: Dispatch<SetStateAction<boolean>>;
    soloVerificados: boolean;
    setSoloVerificados: Dispatch<SetStateAction<boolean>>;
    aceptaPaquetes: boolean;
    setAceptaPaquetes: Dispatch<SetStateAction<boolean>>;
    onCerrarFiltros?: () => void;
  };
  usandoUbicacion: boolean;
  onUsarUbicacionActual: () => void;
  onEditarOrigen: () => void;
  onEditarDestino: () => void;
  onIntercambiar: () => void;
}

export function FormularioRutaInicio({
  ruta,
  animacion,
  fecha: fechaConfig,
  pasajeros,
  filtros,
  usandoUbicacion,
  onUsarUbicacionActual,
  onEditarOrigen,
  onEditarDestino,
  onIntercambiar,
}: Props) {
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
    intercambio: animacionIntercambio,
  } = animacion;
  const {
    masFiltros,
    reducirMovimiento,
    eventos: eventosCercanos,
    evento,
    setEvento,
    eventoElegido,
    setEventoElegido,
    precioMaximo,
    setPrecioMaximo,
    franjaHorario,
    setFranjaHorario,
    tipoVehiculo,
    setTipoVehiculo,
    aceptaMascotas,
    setAceptaMascotas,
    soloVerificados,
    setSoloVerificados,
    aceptaPaquetes,
    setAceptaPaquetes,
  } = filtros;

  return (
                <Animated.View style={{ transform: [{ translateX: desplazamientoRechazoRuta }] }}>
                <TarjetaRuta rechazada={rutaRechazada}>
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
                    animacionIntercambio={animacionIntercambio}
                    usandoUbicacion={usandoUbicacion}
                    onUsarUbicacionActual={onUsarUbicacionActual}
                    onEditarOrigen={onEditarOrigen}
                    onEditarDestino={onEditarDestino}
                    onIntercambiar={onIntercambiar}
                  />
                  <FechaYPasajerosInicio
                    fecha={fechaConfig.fecha}
                    fechaManual={fechaConfig.fechaManual}
                    desde={fechaConfig.desde}
                    hasta={fechaConfig.hasta}
                    calendarResetKey={fechaConfig.calendarResetKey}
                    solicitudAbrirCalendario={fechaConfig.solicitudAbrirCalendario}
                    onChangeFecha={fechaConfig.onChange}
                    pasajeros={pasajeros.cantidad}
                    onChangePasajeros={pasajeros.onChange}
                  />
  
                </TarjetaRuta>
                <FiltrosExtraBusqueda
                  visible={masFiltros}
                  reducirMovimiento={reducirMovimiento}
                  eventos={eventosCercanos}
                  evento={evento}
                  setEvento={setEvento}
                  eventoElegido={eventoElegido}
                  setEventoElegido={setEventoElegido}
                  precioMaximo={precioMaximo}
                  setPrecioMaximo={setPrecioMaximo}
                  franjaHorario={franjaHorario}
                  setFranjaHorario={setFranjaHorario}
                  tipoVehiculo={tipoVehiculo}
                  setTipoVehiculo={setTipoVehiculo}
                  aceptaMascotas={aceptaMascotas}
                  setAceptaMascotas={setAceptaMascotas}
                  soloVerificados={soloVerificados}
                  setSoloVerificados={setSoloVerificados}
                  aceptaPaquetes={aceptaPaquetes}
                  setAceptaPaquetes={setAceptaPaquetes}
                  onCerrar={() => filtros.onCerrarFiltros?.()}
                />
                </Animated.View>
  );
}
