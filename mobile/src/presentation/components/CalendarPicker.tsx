// Archivo: mobile/src/presentation/components/CalendarPicker.tsx
/** Permite elegir una fecha mediante un calendario modal. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { colors, dimensions, fontSize, radius, shadow, spacing } from '../../core/theme/design-system';
import { Icono } from './Icono';
import { HojaInferior } from './HojaInferior';
import { useIdioma } from '../context/IdiomaContext';

type ModoCalendario = 'dia' | 'rango';

export interface SeleccionFechas {
  modo: ModoCalendario;
  fecha: string;
  desde: string;
  hasta: string;
}

interface Props {
  fecha?: string;
  desde?: string;
  hasta?: string;
  placeholder?: string;
  /** Etiqueta superior para integrarlo visualmente con los campos Desde/Hasta. */
  label?: string;
  permitirRango?: boolean;
  /** Fecha mínima inclusiva en formato AAAA-MM-DD. */
  minDate?: string;
  /** Presenta el acceso al calendario como un chip compacto. */
  compacto?: boolean;
  /** Presenta la fecha como una tarjeta horizontal para Buscar viajes. */
  tarjetaCompacta?: boolean;
  /** Marca con el color de marca una fecha individual o un rango completo y válido. */
  completada?: boolean;
  /** Contador incremental para abrir el calendario cuando se completa el destino. */
  abrirEnSolicitud?: number;
  onChange: (seleccion: SeleccionFechas) => void;
}

function formatoFecha(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return anio + '-' + mes + '-' + dia;
}

function fechaDesdeTexto(valor?: string): Date | null {
  if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;

  const partes = valor.split('-').map(Number);
  const fecha = new Date(partes[0], partes[1] - 1, partes[2]);

  return formatoFecha(fecha) === valor ? fecha : null;
}

function fechaCorta(valor: string | undefined, idioma: string): string {
  const fecha = fechaDesdeTexto(valor);

  return fecha
    ? fecha.toLocaleDateString(idioma, {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
      }).replace(',', '')
    : '';
}

export function CalendarPicker({
  fecha,
  desde,
  hasta,
  placeholder,
  label,
  permitirRango = true,
  minDate,
  compacto = false,
  tarjetaCompacta = false,
  completada = false,
  abrirEnSolicitud = 0,
  onChange,
}: Props) {
  const { idioma, t } = useIdioma();
  const { width: anchoVentana } = useWindowDimensions();

  // En pantallas angostas se prioriza el texto y se oculta el chevron.
  const mostrarChevronFecha = anchoVentana > 360;

  const placeholderVisible = placeholder ?? t('home.chooseDate');

  const diasSemana = useMemo(
    () =>
      Array.from({ length: 7 }, (_, indice) =>
        new Intl.DateTimeFormat(idioma, { weekday: 'short' })
          .format(new Date(2024, 0, indice + 1))
          .replace(/\.$/, '')
          .slice(0, 2),
      ),
    [idioma],
  );

  const [visible, setVisible] = useState(false);
  const [modo, setModo] = useState<ModoCalendario>(
    desde || hasta ? 'rango' : 'dia',
  );

  const fechaMinima = fechaDesdeTexto(minDate);
  const textoMinimo = fechaMinima ? formatoFecha(fechaMinima) : '';

  const inicialGuardada = desde || fecha || '';
  const inicialValida =
    inicialGuardada && (!textoMinimo || inicialGuardada >= textoMinimo)
      ? inicialGuardada
      : '';

  const seleccionInicial =
    fechaDesdeTexto(inicialValida) || fechaMinima || new Date();

  const [mes, setMes] = useState(
    new Date(seleccionInicial.getFullYear(), seleccionInicial.getMonth(), 1),
  );

  const [inicioTemporal, setInicioTemporal] = useState<string>(inicialValida);

  const [finTemporal, setFinTemporal] = useState<string>(
    hasta && (!textoMinimo || hasta >= textoMinimo) ? hasta : '',
  );

  const mesAnteriorBloqueado = Boolean(
    fechaMinima &&
      (
        mes.getFullYear() < fechaMinima.getFullYear() ||
        (
          mes.getFullYear() === fechaMinima.getFullYear() &&
          mes.getMonth() <= fechaMinima.getMonth()
        )
      ),
  );

  const celdas = useMemo(() => {
    const primerDia =
      (new Date(mes.getFullYear(), mes.getMonth(), 1).getDay() + 6) % 7;

    const cantidad = new Date(
      mes.getFullYear(),
      mes.getMonth() + 1,
      0,
    ).getDate();

    return [
      ...Array.from({ length: primerDia }, () => 0),
      ...Array.from({ length: cantidad }, (_, i) => i + 1),
    ];
  }, [mes]);

  const modoEtiqueta: ModoCalendario =
    permitirRango && (desde || hasta) ? 'rango' : modo;

  const etiqueta =
    modoEtiqueta === 'dia'
      ? fechaCorta(fecha, idioma) || placeholderVisible
      : desde && hasta
        ? fechaCorta(desde, idioma) + ' – ' + fechaCorta(hasta, idioma)
        : desde
          ? fechaCorta(desde, idioma) + ' – ' + t('calendar.chooseEnd')
          : placeholderVisible;

  const abrir = useCallback(() => {
    const guardada = desde || fecha || '';

    const elegida =
      guardada && (!textoMinimo || guardada >= textoMinimo)
        ? guardada
        : '';

    const elegido =
      fechaDesdeTexto(elegida) ||
      fechaDesdeTexto(textoMinimo) ||
      new Date();

    setMes(new Date(elegido.getFullYear(), elegido.getMonth(), 1));

    // El selector y la búsqueda usan AAAA-MM-DD; no guardar Date aquí.
    // La fecha mínima define el límite y el mes inicial, no una selección implícita.
    setInicioTemporal(elegida);
    setFinTemporal(
      hasta && (!textoMinimo || hasta >= textoMinimo) ? hasta : '',
    );

    setModo(permitirRango && (desde || hasta) ? 'rango' : 'dia');
    setVisible(true);
  }, [
    desde,
    fecha,
    hasta,
    permitirRango,
    textoMinimo,
    setMes,
    setInicioTemporal,
    setFinTemporal,
    setModo,
    setVisible,
  ]);

  const ultimaSolicitudApertura = useRef(0);

  useEffect(() => {
    if (
      !abrirEnSolicitud ||
      abrirEnSolicitud === ultimaSolicitudApertura.current
    ) {
      return;
    }

    const solicitud = abrirEnSolicitud;

    const temporizador = setTimeout(() => {
      if (solicitud === ultimaSolicitudApertura.current) return;

      ultimaSolicitudApertura.current = solicitud;
      abrir();
    }, 0);

    return () => clearTimeout(temporizador);
  }, [abrirEnSolicitud, abrir]);

  const seleccionarDia = (numero: number) => {
    const dia = formatoFecha(
      new Date(mes.getFullYear(), mes.getMonth(), numero),
    );

    if (textoMinimo && dia < textoMinimo) return;

    if (modo === 'dia') {
      setInicioTemporal(dia);
      setFinTemporal('');
      return;
    }

    if (
      !inicioTemporal ||
      (inicioTemporal && finTemporal) ||
      dia < inicioTemporal
    ) {
      setInicioTemporal(dia);
      setFinTemporal('');
    } else {
      setFinTemporal(dia);
    }
  };

  const confirmar = () => {
    if (!inicioTemporal || (textoMinimo && inicioTemporal < textoMinimo)) {
      return;
    }

    if (modo === 'dia') {
      if (!inicioTemporal) return;

      onChange({
        modo,
        fecha: inicioTemporal,
        desde: '',
        hasta: '',
      });
    } else {
      if (
        !inicioTemporal ||
        !finTemporal ||
        (textoMinimo && finTemporal < textoMinimo) ||
        finTemporal < inicioTemporal
      ) {
        return;
      }

      onChange({
        modo,
        fecha: '',
        desde: inicioTemporal,
        hasta: finTemporal,
      });
    }

    setVisible(false);
  };

  const limpiar = () => {
    setInicioTemporal('');
    setFinTemporal('');

    onChange({
      modo,
      fecha: '',
      desde: '',
      hasta: '',
    });

    setVisible(false);
  };

  const fechaSeleccionada = Boolean(fecha || desde || hasta);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          label
            ? label + ': ' + etiqueta
            : t('calendar.chooseDateRange')
        }
        onPress={abrir}
        style={[
          tarjetaCompacta
            ? styles.campoTarjetaCompacta
            : label
              ? styles.campoConEtiqueta
              : styles.campo,

          !tarjetaCompacta && compacto && styles.campoCompacto,

          !tarjetaCompacta &&
            compacto &&
            fechaSeleccionada &&
            styles.campoCompactoActivo,

          !tarjetaCompacta &&
            completada &&
            (
              compacto
                ? styles.campoCompactoCompleto
                : styles.campoCompleto
            ),
        ]}
      >
        {tarjetaCompacta ? (
          <>
            <View style={styles.campoTarjetaIcono}>
              <Icono
                nombre="calendar"
                tamano={17}
                color={colors.primaryDark}
              />
            </View>
            <View style={styles.campoTarjetaTextos}>
              <Text
                style={styles.campoTarjetaEtiqueta}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {label}
              </Text>

              <Text
                style={styles.campoTarjetaValor}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                ellipsizeMode="tail"
              >
                {etiqueta}
              </Text>
            </View>

            {mostrarChevronFecha ? (
              <View style={styles.campoTarjetaChevron}>
                <Icono
                  nombre="chevron-right"
                  tamano={20}
                  color={colors.textMuted}
                />
              </View>
            ) : null}
          </>
        ) : label ? (
          <>
            <View style={styles.grupoEtiqueta}>
              <Text style={styles.etiquetaCampo}>{label}</Text>

              <Text
                style={[
                  styles.campoTexto,
                  !fecha && !desde && styles.placeholder,
                ]}
                numberOfLines={1}
              >
                {etiqueta}
              </Text>
            </View>

            <Icono
              nombre="calendar"
              tamano={20}
              color={colors.primaryDark}
            />
          </>
        ) : (
          <>
            <View
              style={[
                styles.campoIcono,
                compacto && styles.campoIconoCompacto,
                completada &&
                  (
                    compacto
                      ? styles.campoIconoCompactoCompleto
                      : styles.campoIconoCompleto
                  ),
              ]}
            >
              <Icono
                nombre="calendar"
                tamano={compacto ? 16 : 20}
                color={
                  completada || (compacto && fechaSeleccionada)
                    ? colors.onPrimary
                    : colors.primaryDark
                }
              />
            </View>

            <Text
              style={[
                styles.campoTexto,
                !fecha && !desde && styles.placeholder,
                compacto && styles.campoTextoCompacto,
                compacto &&
                  fechaSeleccionada &&
                  styles.campoTextoCompactoActivo,
                completada &&
                  (
                    compacto
                      ? styles.campoTextoCompactoCompleto
                      : styles.campoTextoCompleto
                  ),
              ]}
              numberOfLines={1}
            >
              {etiqueta}
            </Text>

            {!compacto ? (
              <Icono
                nombre="chevron-down"
                tamano={18}
                color={completada ? colors.onPrimary : colors.textMuted}
              />
            ) : null}
          </>
        )}
      </Pressable>

      <Modal
        visible={visible}
        transparent
        animationType="none"
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.fondoModal}>
          <HojaInferior
            visible={visible}
            onCerrar={() => setVisible(false)}
            style={styles.modal}
          >
            <View style={styles.modalCabecera}>
              <View>
                <Text style={styles.titulo}>
                  {t('calendar.modalTitle')}
                </Text>

                <Text style={styles.subtitulo}>
                  {t('calendar.modalSubtitle')}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('calendar.close')}
                onPress={() => setVisible(false)}
                style={styles.cerrar}
              >
                <Icono
                  nombre="x"
                  tamano={20}
                  color={colors.textMuted}
                />
              </Pressable>
            </View>

            {permitirRango ? (
              <View style={styles.segmentos}>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={t('calendar.dayAccessibility')}
                  accessibilityState={{ selected: modo === 'dia' }}
                  onPress={() => {
                    setModo('dia');
                    setFinTemporal('');
                  }}
                  style={[
                    styles.segmento,
                    modo === 'dia' && styles.segmentoActivo,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentoTexto,
                      modo === 'dia' && styles.segmentoTextoActivo,
                    ]}
                  >
                    {t('calendar.day')}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={t('calendar.rangeAccessibility')}
                  accessibilityState={{ selected: modo === 'rango' }}
                  onPress={() => setModo('rango')}
                  style={[
                    styles.segmento,
                    modo === 'rango' && styles.segmentoActivo,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentoTexto,
                      modo === 'rango' && styles.segmentoTextoActivo,
                    ]}
                  >
                    {t('calendar.range')}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.navegacionMes}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('calendar.previousMonth')}
                accessibilityState={{ disabled: mesAnteriorBloqueado }}
                disabled={mesAnteriorBloqueado}
                onPress={() =>
                  setMes(
                    new Date(
                      mes.getFullYear(),
                      mes.getMonth() - 1,
                      1,
                    ),
                  )
                }
                style={[
                  styles.flecha,
                  mesAnteriorBloqueado && styles.flechaDeshabilitada,
                ]}
              >
                <Icono
                  nombre="chevron-left"
                  tamano={20}
                  color={
                    mesAnteriorBloqueado
                      ? colors.border
                      : colors.ink
                  }
                />
              </Pressable>

              <Text style={styles.mesTitulo}>
                {mes.toLocaleDateString(idioma, {
                  month: 'long',
                  year: 'numeric',
                }).replace(/^./, letra => letra.toUpperCase())}
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('calendar.nextMonth')}
                onPress={() =>
                  setMes(
                    new Date(
                      mes.getFullYear(),
                      mes.getMonth() + 1,
                      1,
                    ),
                  )
                }
                style={styles.flecha}
              >
                <Icono
                  nombre="chevron-right"
                  tamano={20}
                  color={colors.ink}
                />
              </Pressable>
            </View>

            <View style={styles.grilla}>
              {diasSemana.map((dia, indice) => (
                <Text key={indice} style={styles.diaSemana}>
                  {dia}
                </Text>
              ))}

              {celdas.map((numero, indice) => {
                if (!numero) {
                  return (
                    <View
                      key={'vacio-' + indice}
                      style={styles.celda}
                    />
                  );
                }

                const valor = formatoFecha(
                  new Date(
                    mes.getFullYear(),
                    mes.getMonth(),
                    numero,
                  ),
                );

                const seleccionado =
                  valor === inicioTemporal || valor === finTemporal;

                const dentroRango = Boolean(
                  modo === 'rango' &&
                    inicioTemporal &&
                    finTemporal &&
                    valor > inicioTemporal &&
                    valor < finTemporal,
                );

                const pasado =
                  valor < (textoMinimo || formatoFecha(new Date()));

                const bloqueado = Boolean(
                  textoMinimo && valor < textoMinimo,
                );

                return (
                  <Pressable
                    key={valor}
                    accessibilityRole="button"
                    accessibilityLabel={new Date(
                      valor + 'T12:00:00',
                    ).toLocaleDateString(idioma, {
                      dateStyle: 'full',
                    })}
                    accessibilityState={{ disabled: bloqueado }}
                    disabled={bloqueado}
                    onPress={() => seleccionarDia(numero)}
                    style={[
                      styles.celda,
                      dentroRango && styles.celdaRango,
                      seleccionado && styles.celdaSeleccionada,
                      bloqueado && styles.celdaDeshabilitada,
                    ]}
                  >
                    <Text
                      style={[
                        styles.numeroDia,
                        pasado && styles.diaPasado,
                        seleccionado && styles.numeroSeleccionado,
                      ]}
                    >
                      {numero}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.resumen}>
              {modo === 'dia'
                ? inicioTemporal
                  ? t('calendar.summaryPrefix').replace(
                      '{date}',
                      fechaCorta(inicioTemporal, idioma),
                    )
                  : t('calendar.chooseDay')
                : inicioTemporal && finTemporal
                  ? fechaCorta(inicioTemporal, idioma) +
                    ' – ' +
                    fechaCorta(finTemporal, idioma)
                  : inicioTemporal
                    ? t('calendar.chooseFinish')
                    : t('calendar.chooseStart')}
            </Text>

            <View style={styles.acciones}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('calendar.clearDate')}
                onPress={limpiar}
                style={styles.botonLimpiar}
              >
                <Text style={styles.limpiarTexto}>
                  {t('home.clear')}
                </Text>
              </Pressable>

              <Pressable
                disabled={
                  !inicioTemporal ||
                  Boolean(textoMinimo && inicioTemporal < textoMinimo) ||
                  (
                    modo === 'rango' &&
                    (!finTemporal || finTemporal < inicioTemporal)
                  )
                }
                accessibilityRole="button"
                accessibilityLabel={t('calendar.applyDate')}
                accessibilityState={{
                  disabled:
                    !inicioTemporal ||
                    Boolean(textoMinimo && inicioTemporal < textoMinimo) ||
                    (
                      modo === 'rango' &&
                      (!finTemporal || finTemporal < inicioTemporal)
                    ),
                }}
                onPress={confirmar}
                style={[
                  styles.botonConfirmar,
                  (
                    !inicioTemporal ||
                    Boolean(textoMinimo && inicioTemporal < textoMinimo) ||
                    (
                      modo === 'rango' &&
                      (!finTemporal || finTemporal < inicioTemporal)
                    )
                  ) && styles.botonDeshabilitado,
                ]}
              >
                <Text style={styles.confirmarTexto}>
                  {t('calendar.applyDate')}
                </Text>
              </Pressable>
            </View>
          </HojaInferior>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  campo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 52,
    marginBottom: spacing.sm,
  },

  campoConEtiqueta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    minHeight: 58,
    backgroundColor: 'transparent',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  grupoEtiqueta: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },

  etiquetaCampo: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },

  campoCompacto: {
    width: '100%',
    minHeight: 44,
    marginBottom: 0,
    paddingHorizontal: spacing.sm,
    gap: 4,
    borderWidth: 0,
    borderRadius: radius.pill,
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },

  campoCompactoActivo: {
    backgroundColor: colors.primaryAction,
  },

  campoCompactoCompleto: {
    backgroundColor: colors.primaryAction,
  },

  campoCompleto: {
    backgroundColor: colors.primaryAction,
  },

  campoIcono: {
    width: dimensions.iconSurface,
    height: dimensions.iconSurface,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },

  campoIconoCompacto: {
    width: 20,
    height: 20,
    backgroundColor: 'transparent',
    marginRight: 0,
  },

  campoIconoCompactoCompleto: {
    backgroundColor: 'transparent',
  },

  campoIconoCompleto: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },

  campoTexto: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },

  placeholder: {
    color: colors.textMuted,
    fontWeight: '500',
  },

  campoTextoCompacto: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 18,
    color: colors.ink,
    fontWeight: '800',
    letterSpacing: 0.05,
  },

  campoTextoCompactoActivo: {
    color: colors.onPrimary,
  },

  campoTextoCompactoCompleto: {
    color: colors.onPrimary,
    fontWeight: '800',
  },

  campoTextoCompleto: {
    color: colors.onPrimary,
    fontWeight: '700',
  },

  // Tarjeta independiente de fecha para Buscar viajes.
  campoTarjetaCompacta: {
    width: '100%',
    height: 63,
    minHeight: 63,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingLeft: 15,
    paddingRight: 15,
    marginBottom: 0,
    borderWidth: 0,
    borderRadius: 15,
    backgroundColor: colors.surface,
    ...shadow.card,
  },

  campoTarjetaIcono: {
    width: 20,
    height: 20,
    flexShrink: 0,
    marginRight: 8,
    marginBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  campoTarjetaTextos: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },

  campoTarjetaEtiqueta: {
    color: colors.textMuted,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: -0.1,
  },

  campoTarjetaEtiquetaCompacta: {
    fontSize: 12,
    lineHeight: 16,
  },

  campoTarjetaValor: {
    color: colors.ink,
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 2,
    fontWeight: '500',
    letterSpacing: -0.2,
  },

  campoTarjetaChevron: {
    width: 18,
    height: 18,
    flexShrink: 0,
    marginLeft: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },

  fondoModal: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlay,
  },

  modal: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: spacing.lg,
    paddingBottom: spacing.sm,
  },

  modalCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },

  titulo: {
    fontSize: fontSize.lg,
    color: colors.ink,
    fontWeight: '700',
  },

  subtitulo: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    marginTop: 3,
  },

  cerrar: {
    width: dimensions.touchTarget,
    height: dimensions.touchTarget,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  segmentos: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    padding: 4,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },

  segmento: {
    flex: 1,
    minHeight: dimensions.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },

  segmentoActivo: {
    backgroundColor: colors.primarySoft,
  },

  segmentoTexto: {
    color: colors.textMuted,
    fontWeight: '700',
    fontSize: fontSize.sm,
  },

  segmentoTextoActivo: {
    color: colors.primaryDark,
  },

  navegacionMes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },

  flecha: {
    minWidth: dimensions.touchTarget,
    minHeight: dimensions.touchTarget,
    padding: spacing.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  flechaDeshabilitada: {
    opacity: 0.45,
  },

  celdaDeshabilitada: {
    opacity: 0.42,
  },

  mesTitulo: {
    color: colors.ink,
    fontSize: fontSize.md,
    fontWeight: '700',
  },

  grilla: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  diaSemana: {
    width: '14.2857%',
    textAlign: 'center',
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textMuted,
    paddingVertical: spacing.sm,
  },

  celda: {
    minWidth: 44,
    minHeight: 44,
    width: '14.2857%',
    height: dimensions.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
  },

  celdaSeleccionada: {
    backgroundColor: colors.primaryAction,
  },

  celdaRango: {
    backgroundColor: colors.primarySoft,
  },

  numeroDia: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },

  numeroSeleccionado: {
    color: colors.onPrimary,
    fontWeight: '700',
  },

  diaPasado: {
    color: colors.textMuted,
  },

  resumen: {
    minHeight: 24,
    color: colors.textMuted,
    textAlign: 'center',
    fontSize: fontSize.sm,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },

  acciones: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },

  botonLimpiar: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  limpiarTexto: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.textMuted,
  },

  botonConfirmar: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primaryAction,
    alignItems: 'center',
    justifyContent: 'center',
  },

  botonDeshabilitado: {
    opacity: 0.4,
  },

  confirmarTexto: {
    color: colors.onPrimary,
    fontWeight: '700',
    fontSize: fontSize.sm,
  },
});