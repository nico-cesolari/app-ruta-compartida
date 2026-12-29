// Archivo: mobile/src/presentation/components/CalendarPicker.tsx
/** Permite elegir una fecha mediante un calendario modal. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { colors } from '../../core/theme/design-system';
import { Icono } from './Icono';
import { styles } from '../styles/CalendarPicker.styles';
import { HojaInferior } from './HojaInferior';
import { useIdioma } from '../context/IdiomaContext';

type ModoCalendario = 'dia' | 'rango';

export interface SeleccionFechas {
  modo: ModoCalendario;
  fecha: string;
  fechas?: string[];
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
  seleccionMultiple?: boolean;
  fechas?: string[];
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
  seleccionMultiple = false,
  fechas = [],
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
  const [fechasTemporales, setFechasTemporales] = useState<string[]>(fechas);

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

  const etiqueta = seleccionMultiple
    ? (fechas.length ? `${fechas.length} días seleccionados` : placeholderVisible)
    : modoEtiqueta === 'dia'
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
    setFechasTemporales(seleccionMultiple
      ? fechas.filter(valor => !textoMinimo || valor >= textoMinimo)
      : (elegida ? [elegida] : []));

    setModo(permitirRango && (desde || hasta) ? 'rango' : 'dia');
    setVisible(true);
  }, [
    desde,
    fecha,
    hasta,
    permitirRango,
    textoMinimo,
    seleccionMultiple,
    fechas,
    setFechasTemporales,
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

    if (seleccionMultiple) {
      setFechasTemporales(actuales => actuales.includes(dia)
        ? actuales.filter(valor => valor !== dia)
        : [...actuales, dia].sort());
      setInicioTemporal(dia);
      setFinTemporal('');
      return;
    }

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
    if (seleccionMultiple) {
      const seleccionadas = [...new Set(fechasTemporales)].filter(valor => !textoMinimo || valor >= textoMinimo).sort();
      if (!seleccionadas.length) return;
      onChange({ modo: 'dia', fecha: seleccionadas[0], fechas: seleccionadas, desde: '', hasta: '' });
      setVisible(false);
      return;
    }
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
    setFechasTemporales([]);

    onChange({ modo, fecha: '', ...(seleccionMultiple ? { fechas: [] } : {}), desde: '', hasta: '' });

    setVisible(false);
  };

  const fechaSeleccionada = Boolean(fecha || desde || hasta || fechas.length);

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

                const seleccionado = seleccionMultiple
                  ? fechasTemporales.includes(valor)
                  : valor === inicioTemporal || valor === finTemporal;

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
              {seleccionMultiple
                ? `${fechasTemporales.length} fechas seleccionadas`
                : modo === 'dia'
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
                  (seleccionMultiple ? fechasTemporales.length === 0 : !inicioTemporal) || (!seleccionMultiple && Boolean(textoMinimo && inicioTemporal < textoMinimo)) ||
                  (
                    modo === 'rango' &&
                    (!finTemporal || finTemporal < inicioTemporal)
                  )
                }
                accessibilityRole="button"
                accessibilityLabel={t('calendar.applyDate')}
                accessibilityState={{
                  disabled:
                    (seleccionMultiple ? fechasTemporales.length === 0 : !inicioTemporal) || (!seleccionMultiple && Boolean(textoMinimo && inicioTemporal < textoMinimo)) ||
                    (
                      modo === 'rango' &&
                      (!finTemporal || finTemporal < inicioTemporal)
                    ),
                }}
                onPress={confirmar}
                style={[
                  styles.botonConfirmar,
                  (
                    (seleccionMultiple ? fechasTemporales.length === 0 : !inicioTemporal) || (!seleccionMultiple && Boolean(textoMinimo && inicioTemporal < textoMinimo)) ||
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

