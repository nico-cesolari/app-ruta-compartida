// Archivo: mobile/src/presentation/components/inicio/FiltrosExtraBusqueda.tsx
import type { Dispatch, SetStateAction } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Evento } from '../../../modules/eventos';
import type { FranjaHorarioSalida, TipoVehiculoFiltro } from '../../../modules/viajes';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { HojaInferior } from '../HojaInferior';
import { BotonAccion } from '../BotonAccion';
import { Icono, type NombreIcono } from '../Icono';
import { styles } from '../../styles/PantallaInicio.styles';
import { useIdioma } from '../../context/IdiomaContext';
import { limitarCaracteresUnicode } from '../../utils/TextoUnicode';

interface Props {
  visible: boolean;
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
  onCerrar: () => void;
}



/** Chip accesible para elegir una opción de filtro sin duplicar estilos ni estados. */
function ChipFiltro({
  etiqueta,
  seleccionado,
  icono,
  onPress,
  rolAccesible = 'radio',
}: {
  etiqueta: string;
  seleccionado: boolean;
  icono?: NombreIcono;
  rolAccesible?: 'radio' | 'checkbox';
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={rolAccesible}
      accessibilityLabel={etiqueta}
      accessibilityState={rolAccesible === 'checkbox'
        ? { checked: seleccionado }
        : { selected: seleccionado }}
      onPress={onPress}
      style={({ pressed }) => [
        stylesModal.chip,
        seleccionado && stylesModal.chipActivo,
        pressed && stylesModal.chipPresionado,
      ]}
    >
      {icono ? (
        <Icono
          nombre={icono}
          tamano={15}
          color={seleccionado ? colors.onPrimary : colors.textMuted}
        />
      ) : null}
      <Text style={[stylesModal.chipTexto, seleccionado && stylesModal.chipTextoActivo]}>
        {etiqueta}
      </Text>
    </Pressable>
  );
}

/** Filtros respaldados por los datos de viaje y aplicados antes de mostrar los resultados. */
export function FiltrosExtraBusqueda({
  visible,
  reducirMovimiento,
  eventos,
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
  onCerrar,
}: Props) {
  const { t } = useIdioma();
  const franjas: { valor: FranjaHorarioSalida | ''; etiqueta: string }[] = [
    { valor: '', etiqueta: t('home.anyTime') },
    { valor: 'manana', etiqueta: t('home.morning') },
    { valor: 'tarde', etiqueta: t('home.afternoon') },
    { valor: 'noche', etiqueta: t('home.night') },
  ];
  const vehiculos: { valor: TipoVehiculoFiltro | ''; etiqueta: string; icono: NombreIcono }[] = [
    { valor: '', etiqueta: t('home.allVehicles'), icono: 'grid' },
    { valor: 'auto', etiqueta: t('home.car'), icono: 'car-front' },
    { valor: 'colectivo', etiqueta: t('home.bus'), icono: 'truck' },
    { valor: 'trafic', etiqueta: t('home.van'), icono: 'truck' },
  ];
  const hayFiltrosActivos = Boolean(
    evento.trim()
    || precioMaximo.trim()
    || franjaHorario
    || tipoVehiculo
    || aceptaMascotas
    || aceptaPaquetes
    || soloVerificados,
  );

  const restablecer = () => {
    setEvento('');
    setEventoElegido(null);
    setPrecioMaximo('');
    setFranjaHorario('');
    setTipoVehiculo('');
    setAceptaMascotas(false);
    setSoloVerificados(false);
    setAceptaPaquetes(false);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onCerrar}
    >
      <KeyboardAvoidingView style={stylesModal.fondo} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={0}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.closeFilters')}
          onPress={onCerrar}
          style={StyleSheet.absoluteFill}
        />
        <HojaInferior visible={visible} onCerrar={onCerrar} cerrarAlArrastrar={false} reducirMovimiento={reducirMovimiento !== false} style={stylesModal.hoja}>
          <View style={stylesModal.cabecera}>
            <View style={stylesModal.iconoCabecera}>
              <Icono nombre="sliders" tamano={19} color={colors.primaryContrast} />
            </View>
            <View style={stylesModal.titulos}>
              <Text style={stylesModal.titulo}>{t('home.filterPanelTitle')}</Text>
              <Text style={stylesModal.subtitulo}>{t('home.filterPanelDescription')}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('home.closeFilters')}
              onPress={onCerrar}
              style={stylesModal.cerrar}
            >
              <Icono nombre="x" tamano={19} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView
            style={stylesModal.scroll}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={true}
            contentContainerStyle={stylesModal.contenido}
          >
            <Text style={stylesModal.etiqueta}>{t('home.departureTime')}</Text>
            <View style={stylesModal.chipsFila}>
              {franjas.map(opcion => (
                <ChipFiltro
                  key={opcion.valor || 'cualquiera'}
                  etiqueta={opcion.etiqueta}
                  seleccionado={franjaHorario === opcion.valor}
                  onPress={() => setFranjaHorario(opcion.valor)}
                />
              ))}
            </View>

            <Text style={stylesModal.etiqueta}>{t('home.vehicleType')}</Text>
            <View style={stylesModal.chipsFila}>
              {vehiculos.map(opcion => (
                <ChipFiltro
                  key={opcion.valor || 'todos'}
                  etiqueta={opcion.etiqueta}
                  icono={opcion.icono}
                  seleccionado={tipoVehiculo === opcion.valor}
                  onPress={() => setTipoVehiculo(opcion.valor)}
                />
              ))}
            </View>

            <Text style={stylesModal.etiqueta}>{t('home.travelPreferences')}</Text>
            <View style={stylesModal.chipsFila}>
              <ChipFiltro
                etiqueta={t('home.acceptsPets')}
                icono="heart"
                rolAccesible="checkbox"
                seleccionado={aceptaMascotas}
                onPress={() => setAceptaMascotas(actual => !actual)}
              />
              <ChipFiltro
                etiqueta={t('home.verifiedDriversOnly')}
                icono="shield"
                rolAccesible="checkbox"
                seleccionado={soloVerificados}
                onPress={() => setSoloVerificados(actual => !actual)}
              />
              <ChipFiltro
                etiqueta={t('home.acceptsPackages')}
                icono="package"
                rolAccesible="checkbox"
                seleccionado={aceptaPaquetes}
                onPress={() => setAceptaPaquetes(actual => !actual)}
              />
            </View>
            <Text style={stylesModal.ayuda}>
              {t('home.verifiedDriversHelp')}
            </Text>

            <Text style={stylesModal.etiqueta}>{t('home.optionalEvent')}</Text>
            <View style={styles.campoConIcono}>
              <Icono nombre="tag" tamano={18} color={colors.primaryDark} />
              <TextInput
                value={evento}
                onChangeText={texto => { setEvento(limitarCaracteresUnicode(texto, 120)); setEventoElegido(null); }}
                placeholder={t('home.searchEventPlaceholder')}
                placeholderTextColor={colors.textMuted}
                style={styles.inputIcono}
                accessibilityLabel={t('home.filterByEvent')}
              />
              {evento.trim() ? (
                <Pressable accessibilityRole="button" accessibilityLabel={t('home.clearEventFilter')} onPress={() => { setEvento(''); setEventoElegido(null); }} style={stylesModal.limpiarCampo}>
                  <Icono nombre="x-circle" tamano={17} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
            {eventos.length ? (
              <View style={styles.eventosPopulares}>
                <Text style={styles.eventosPopularesTitulo}>{t('home.nearbyEvents')}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.listaEventosPopulares}>
                  {eventos.slice(0, 8).map(item => (
                    <Pressable
                      key={item.id}
                      accessibilityRole="radio"
                      accessibilityLabel={t('home.filterByEventName').replace('{name}', item.nombre)}
                      accessibilityState={{ selected: eventoElegido?.id === item.id }}
                      onPress={() => { setEventoElegido(item); setEvento(item.nombre); }}
                      style={[styles.chipEvento, eventoElegido?.id === item.id && styles.chipEventoActivo]}
                    >
                      <Icono nombre="tag" tamano={13} color={eventoElegido?.id === item.id ? colors.primaryContrast : colors.textMuted} />
                      <Text style={[styles.chipEventoTexto, eventoElegido?.id === item.id && styles.chipFechaTextoActivo]} numberOfLines={1}>{item.nombre}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            <Text style={stylesModal.etiqueta}>{t('home.maximumPricePerSeat')}</Text>
            <View style={styles.campoConIcono}>
              <Icono nombre="dollar-sign" tamano={18} color={colors.primaryDark} />
              <TextInput
                value={precioMaximo ? Number(precioMaximo).toLocaleString('es-AR') : ''}
                onChangeText={valor => setPrecioMaximo(valor.replace(/\D/g, '').slice(0, 9))}
                maxLength={9}
                placeholder={t('home.noLimit')}
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                style={styles.inputIcono}
                accessibilityLabel={t('home.priceMaxAccessibility')}
              />
              <Text style={styles.monedaARS}>ARS</Text>
            </View>
            <Text style={stylesModal.ayuda}>{t('home.priceSeatHelp')}</Text>
          </ScrollView>

          <View style={stylesModal.pie}>
            {hayFiltrosActivos ? (
              <BotonAccion
                label={t('home.resetAdvancedFilters')}
                variante="secundario"
                compacto
                onPress={restablecer}
                accessibilityLabel={t('home.resetAdvancedFilters')}
                accessibilityHint={t('home.resetAdvancedFiltersHint')}
                style={stylesModal.restablecer}
              />
            ) : null}
            <BotonAccion
              label={t('home.filtersDone')}
              onPress={onCerrar}
              accessibilityLabel={t('home.filtersDoneAccessibility')}
              style={stylesModal.aplicar}
            />
          </View>
        </HojaInferior>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const stylesModal = StyleSheet.create({
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlayDialog },
  hoja: { height: '88%', maxHeight: '88%', paddingHorizontal: spacing.md, backgroundColor: colors.sheetBackground },
  scroll: { flex: 1, minHeight: 0 },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs, paddingBottom: spacing.md },
  iconoCabecera: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  titulos: { flex: 1, minWidth: 0 },
  titulo: { color: colors.ink, fontSize: 19, fontWeight: '800' },
  subtitulo: { color: colors.textMuted, fontSize: 14, lineHeight: 19, marginTop: 2 },
  cerrar: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  contenido: { paddingHorizontal: spacing.xs, paddingBottom: spacing.md, gap: spacing.sm },
  etiqueta: { color: colors.ink, fontSize: 14, fontWeight: '800', marginTop: spacing.sm },
  chipsFila: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipActivo: { backgroundColor: colors.primaryAction, borderColor: colors.primaryAction },
  chipPresionado: { opacity: 0.78 },
  chipTexto: { color: colors.text, fontSize: 14, fontWeight: '700' },
  chipTextoActivo: { color: colors.onPrimary },
  limpiarCampo: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  ayuda: { color: colors.textMuted, fontSize: 14, lineHeight: 19, marginTop: spacing.xs },
  pie: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  restablecer: { minHeight: 52, flexShrink: 0, paddingHorizontal: spacing.md },
  aplicar: { minHeight: 52, flex: 1 },
});
