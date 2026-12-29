// Archivo: mobile/src/presentation/components/inicio/ModalSelectorRutaCompartido.tsx
import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Keyboard, PanResponder, useWindowDimensions } from 'react-native';
import type { Dispatch, SetStateAction } from 'react';
import type { LocalidadArgentina } from '../LocalidadAutocomplete';
import type { Evento } from '../../../modules/eventos';
import { CIUDADES_FRECUENTES } from '../../../modules/localidades';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../../core/theme/design-system';
import { sameRoute } from '../../../core/utils/localidad';
import { usePreferenciaMovimientoReducido } from '../../hooks/usePreferenciaMovimientoReducido';
import { ModalSelectorLocalidadInicio } from './ModalSelectorLocalidadInicio';

type Extremo = 'origen' | 'destino';

interface Props {
  localidadEditando: Extremo | null;
  setLocalidadEditando: Dispatch<SetStateAction<Extremo | null>>;
  origenSeleccionado: LocalidadArgentina | null;
  destinoSeleccionado: LocalidadArgentina | null;
  onSeleccionarLocalidad: (extremo: Extremo, localidad: LocalidadArgentina | null) => void;
  sugerenciasIniciales: LocalidadArgentina[];
  usandoUbicacion: boolean;
  usarUbicacionActual: () => Promise<LocalidadArgentina | null>;
  errorUbicacion: string | null;
  setErrorUbicacion: Dispatch<SetStateAction<string | null>>;
  ubicacionUsuario: { latitud: number; longitud: number } | null;
  selectorResetKey?: number;
  desplazamientoRechazoRuta?: Animated.Value;
  valorAlternativoOrigen?: string | null;
  valorAlternativoDestino?: string | null;
  eventosInline?: Evento[];
  eventosCargandoInline?: boolean;
  errorEventosInline?: string | null;
  onBuscarEventosInline?: (extremo: Extremo, consulta: string) => void;
  onSeleccionarEventoInline?: (extremo: Extremo, evento: Evento) => void;
  onReintentarEventosInline?: () => void;
  onAbrirSelectorEventos?: (extremo: Extremo) => void;
  onSiguienteExtremo?: (extremo: Extremo) => void;
  permitirMismaLocalidad?: boolean;
}

export function ModalSelectorRutaCompartido({
  localidadEditando,
  setLocalidadEditando,
  origenSeleccionado,
  destinoSeleccionado,
  onSeleccionarLocalidad,
  sugerenciasIniciales,
  usandoUbicacion,
  usarUbicacionActual,
  errorUbicacion,
  setErrorUbicacion,
  ubicacionUsuario,
  selectorResetKey = 0,
  desplazamientoRechazoRuta: desplazamientoExterno,
  valorAlternativoOrigen = null,
  valorAlternativoDestino = null,
  eventosInline = [],
  eventosCargandoInline = false,
  errorEventosInline = null,
  onBuscarEventosInline,
  onSeleccionarEventoInline,
  onReintentarEventosInline,
  onAbrirSelectorEventos,
  onSiguienteExtremo,
  permitirMismaLocalidad = false,
}: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reducirMovimiento = usePreferenciaMovimientoReducido();
  const [selectorModalListo, setSelectorModalListo] = useState(false);
  const [alturaTecladoSelector, setAlturaTecladoSelector] = useState(0);
  const [desplazamientoPropio] = useState(() => new Animated.Value(0));
  const desplazamientoRechazoRuta = desplazamientoExterno ?? desplazamientoPropio;
  const [selectorPanResponder] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_evento, gesto) => gesto.dy > 8 && Math.abs(gesto.dy) > Math.abs(gesto.dx),
    onPanResponderRelease: (_evento, gesto) => {
      if (gesto.dy > 80) {
        setLocalidadEditando(null);
        setErrorUbicacion(null);
      }
    },
  }));

  useEffect(() => {
    const mostrar = Keyboard.addListener('keyboardDidShow', evento => {
      setAlturaTecladoSelector(evento.endCoordinates?.height ?? 0);
    });
    const ocultar = Keyboard.addListener('keyboardDidHide', () => setAlturaTecladoSelector(0));
    return () => {
      mostrar.remove();
      ocultar.remove();
    };
  }, []);

  useEffect(() => {
    if (localidadEditando === null) {
      // Reinicia el foco para que la próxima apertura siga la secuencia de Buscar tu viaje.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectorModalListo(false);
    }
  }, [localidadEditando]);

  const destinosIguales = Boolean(
    !permitirMismaLocalidad
    && origenSeleccionado
    && destinoSeleccionado
    && sameRoute(origenSeleccionado.etiqueta, destinoSeleccionado.etiqueta),
  );
  const localidadesRecientesModal = useMemo(() => sugerenciasIniciales
    .filter(localidad => permitirMismaLocalidad || !(localidadEditando === 'destino' && origenSeleccionado
      && sameRoute(localidad.etiqueta, origenSeleccionado.etiqueta)))
    .slice(0, 8), [sugerenciasIniciales, localidadEditando, origenSeleccionado, permitirMismaLocalidad]);
  const ciudadesFrecuentesModal = useMemo(() => CIUDADES_FRECUENTES
    .filter(localidad => permitirMismaLocalidad || !(localidadEditando === 'destino' && origenSeleccionado
      && sameRoute(localidad.etiqueta, origenSeleccionado.etiqueta)))
    .filter(localidad => !localidadesRecientesModal.some(reciente =>
      sameRoute(reciente.etiqueta, localidad.etiqueta))), [localidadEditando, origenSeleccionado, localidadesRecientesModal, permitirMismaLocalidad]);
  const sugerenciasRapidasModal = useMemo(() => [
    ...localidadesRecientesModal.slice(0, 3),
    ...ciudadesFrecuentesModal,
  ].slice(0, 5), [localidadesRecientesModal, ciudadesFrecuentesModal]);

  return (
    <ModalSelectorLocalidadInicio
      localidadEditando={localidadEditando}
      setLocalidadEditando={setLocalidadEditando}
      setErrorUbicacion={setErrorUbicacion}
      selectorModalListo={selectorModalListo}
      setSelectorModalListo={setSelectorModalListo}
      colorFondo={localidadEditando === 'destino' ? colors.overlay : colors.overlayLight}
      alturaMaximaSelector={Math.round(height * 0.9)}
      insets={insets}
      alturaTecladoSelector={alturaTecladoSelector}
      reducirMovimiento={reducirMovimiento}
      panHandlers={selectorPanResponder.panHandlers}
      rutaRechazada={destinosIguales}
      origenSeleccionado={origenSeleccionado}
      destinoSeleccionado={destinoSeleccionado}
      destinosIguales={destinosIguales}
      selectorResetKey={selectorResetKey}
      desplazamientoRechazoRuta={desplazamientoRechazoRuta}
      usandoUbicacion={usandoUbicacion}
      usarUbicacionActual={usarUbicacionActual}
      seleccionarLocalidad={onSeleccionarLocalidad}
      sugerenciasRapidasModal={sugerenciasRapidasModal}
      ubicacionUsuario={ubicacionUsuario}
      errorUbicacion={errorUbicacion}
      sugerenciasConViajes={[]}
      ciudadesFrecuentesModal={ciudadesFrecuentesModal}
      secuenciaOrigenActiva={false}
      saltarSecuenciaOrigen={() => undefined}
      mostrarUbicacionActual
      valorAlternativoOrigen={valorAlternativoOrigen}
      valorAlternativoDestino={valorAlternativoDestino}
      eventosInline={eventosInline}
      eventosCargandoInline={eventosCargandoInline}
      errorEventosInline={errorEventosInline}
      onBuscarEventosInline={onBuscarEventosInline}
      onSeleccionarEventoInline={onSeleccionarEventoInline}
      onReintentarEventosInline={onReintentarEventosInline}
      onAbrirSelectorEventos={onAbrirSelectorEventos}
      onSiguienteExtremo={onSiguienteExtremo}
    />
  );
}
