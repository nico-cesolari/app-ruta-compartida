// Archivo: mobile/src/presentation/screens/PantallaSolicitudesViaje.tsx
/** Permite publicar solicitudes de viaje y consultar las solicitudes activas. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, radius } from '../../core/theme/theme';
import { BotonAccion } from '../components/BotonAccion';
import { ErrorBanner } from '../components/errors/BannerError';
import { EstadoVacio } from '../components/EstadoVacio';
import { TarjetaSolicitudViaje } from '../components/TarjetaSolicitudViaje';
import { agruparSolicitudesPorRuta, coincideBusquedaSolicitud } from '../utils/SolicitudesViaje.utils';
import { obtenerElementosDePagina } from '../utils/Paginacion';
import { styles as estilosSolicitudes } from '../styles/SolicitudesViaje.styles';
import { useServiciosSolicitudesViaje } from '../hooks/useServiciosSolicitudesViaje';
import { Icono } from '../components/Icono';
import { SelectorLocalidad } from '../components/LocalidadAutocomplete';
import type { LocalidadArgentina } from '../../domain/entities/LocalidadArgentina';

type Solicitud = {
  id: string;
  origen: string;
  destino: string;
  fecha_salida: string;
  estado: string;
  creado?: string;
  pasajero_nombre?: string | null;
  evento_id?: string | null;
  evento_nombre?: string | null;
  evento_ubicacion?: string | null;
};

interface Props {
  onVolver: () => void;
  esConductor: boolean;
}

const ELEMENTOS_POR_PAGINA = 10;

const fechaLocalISO = (fecha: Date) => {
  const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};
const fechaHoy = () => fechaLocalISO(new Date());
/** Propone el siguiente cuarto de hora para evitar iniciar con una hora que ya pasó. */
const proximaHoraDisponible = () => {
  const ahora = new Date();
  ahora.setSeconds(0, 0);
  ahora.setMinutes(Math.ceil((ahora.getMinutes() + 1) / 15) * 15);
  return { fecha: fechaLocalISO(ahora), hora: ahora.toTimeString().slice(0, 5) };
};
const claveDiaArgentina = (fecha: Date) => {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Cordoba',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha);
  const parte = (tipo: string) => partes.find(item => item.type === tipo)?.value ?? '';
  return `${parte('year')}-${parte('month')}-${parte('day')}`;
};
const nombreMes = (fecha: Date) => fecha.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
const fechaVisible = (valor: string) => {
  if (!valor) return 'Elegir fecha';
  const [anio, mes, dia] = valor.split('-').map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString('es-AR', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  });
};

export function SolicitudesViajeScreen({ onVolver, esConductor }: Props) {
  const servicios = useServiciosSolicitudesViaje();
  const consultaVersionRef = useRef(0);
  const listaAlertasRef = useRef<FlatList<Solicitud> | null>(null);
  const [paginaActual, setPaginaActual] = useState(1);
  const montadaRef = useRef(true);
  const [origen, setOrigen] = useState<LocalidadArgentina | null>(null);
  const [destino, setDestino] = useState<LocalidadArgentina | null>(null);
  const salidaInicial = useMemo(() => proximaHoraDisponible(), []);
  const [fecha, setFecha] = useState(salidaInicial.fecha);
  const [hora, setHora] = useState(salidaInicial.hora);
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [limpiandoAlertas, setLimpiandoAlertas] = useState(false);
  const [alertasPublicadasHoy, setAlertasPublicadasHoy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [formularioAlertaAbierto, setFormularioAlertaAbierto] = useState(false);
  const [calendarioVisible, setCalendarioVisible] = useState(false);
  const [selectorHoraVisible, setSelectorHoraVisible] = useState(false);
  const [mesVisible, setMesVisible] = useState(() => {
    const ahora = new Date();
    return new Date(ahora.getFullYear(), ahora.getMonth(), 1);
  });
  const [horaTemporal, setHoraTemporal] = useState(salidaInicial.hora);
  const publicandoRef = useRef(false);
  const formularioAlertaInicializadoRef = useRef(false);

  useEffect(() => {
    montadaRef.current = true;
    return () => {
      montadaRef.current = false;
      consultaVersionRef.current += 1;
    };
  }, []);

  /** Descarta respuestas antiguas y evita actualizar el estado después de desmontar. */
  const cargar = useCallback(async () => {
    if (!montadaRef.current) return;
    const versionConsulta = ++consultaVersionRef.current;
    setCargando(true);
    setError(null);

    try {
      const respuesta = await servicios.obtenerSolicitudes(esConductor ? 'conductor' : 'pasajero');
      if (!montadaRef.current || versionConsulta !== consultaVersionRef.current) return;
      setSolicitudes(respuesta.solicitudes);
      if (!esConductor) {
        const conteoInformado = Number(respuesta.alertas_publicadas_hoy);
        if (Number.isFinite(conteoInformado)) {
          setAlertasPublicadasHoy(Math.max(0, Math.floor(conteoInformado)));
        } else {
          const hoy = claveDiaArgentina(new Date());
          setAlertasPublicadasHoy(respuesta.solicitudes.filter(solicitud => {
            if (!solicitud.creado) return false;
            const fechaCreacion = new Date(solicitud.creado);
            return Number.isFinite(fechaCreacion.getTime())
              && claveDiaArgentina(fechaCreacion) === hoy;
          }).length);
        }
      }
      if (!esConductor && !formularioAlertaInicializadoRef.current) {
        formularioAlertaInicializadoRef.current = true;
        setFormularioAlertaAbierto(respuesta.solicitudes.length === 0);
      }
    } catch (e) {
      if (montadaRef.current && versionConsulta === consultaVersionRef.current) {
        setError(e instanceof Error ? e.message : 'No se pudieron cargar las solicitudes.');
      }
    } finally {
      if (montadaRef.current && versionConsulta === consultaVersionRef.current) {
        setCargando(false);
      }
    }
  }, [esConductor, servicios]);

  /** Unifica el botón, el gesto pull-to-refresh y el reintento. */
  const recargarSolicitudes = useCallback(() => {
    setPaginaActual(1);
    void cargar();
  }, [cargar]);

  useEffect(() => { void cargar(); }, [cargar]);

  const diasCalendario = useMemo(() => {
    const primerDia = new Date(mesVisible.getFullYear(), mesVisible.getMonth(), 1);
    const cantidad = new Date(mesVisible.getFullYear(), mesVisible.getMonth() + 1, 0).getDate();
    const desplazamiento = (primerDia.getDay() + 6) % 7;
    return [...Array(desplazamiento).fill(null), ...Array.from({ length: cantidad }, (_, i) => i + 1)];
  }, [mesVisible]);

  const cambiarMes = (cantidad: number) => {
    setMesVisible(actual => new Date(actual.getFullYear(), actual.getMonth() + cantidad, 1));
  };

  const elegirFecha = (dia: number) => {
    const elegida = new Date(mesVisible.getFullYear(), mesVisible.getMonth(), dia);
    if (fechaLocalISO(elegida) < fechaHoy()) return;
    setFecha(fechaLocalISO(elegida));
    setCalendarioVisible(false);
    setError(null);
  };

  const intercambiarRuta = () => {
    setOrigen(destino);
    setDestino(origen);
    setError(null);
    setMensaje(null);
  };

  const salidaSeleccionada = useMemo(() => {
    const salida = new Date(`${fecha}T${hora}:00`);
    return !Number.isNaN(salida.getTime()) && salida.getTime() > Date.now();
  }, [fecha, hora]);
  const rutaCompleta = Boolean(origen && destino);

  const publicar = async () => {
    if (publicandoRef.current || guardando) return;
    if (!origen || !destino) {
      setError('Seleccioná una localidad de origen y otra de destino de la lista.');
      return;
    }
    if (origen.id === destino.id || (origen.nombre === destino.nombre && origen.provincia === destino.provincia)) {
      setError('El origen y el destino deben ser diferentes.');
      return;
    }
    const salida = new Date(`${fecha}T${hora}:00`);
    if (Number.isNaN(salida.getTime()) || salida.getTime() <= Date.now()) {
      setError('Elegí una fecha y hora futuras.');
      return;
    }
    publicandoRef.current = true;
    setGuardando(true);
    setError(null);
    setMensaje(null);
    try {
      await servicios.crearSolicitud({
        origen: origen.etiqueta,
        destino: destino.etiqueta,
        fecha_salida: salida.toISOString(),
      });
      setMensaje('Tu alerta quedó publicada. Los conductores con coincidencias en la zona o el recorrido pueden verla.');
      setFormularioAlertaAbierto(false);
      setPaginaActual(1);
      setOrigen(null);
      setDestino(null);
      const siguienteSalida = proximaHoraDisponible();
      setFecha(siguienteSalida.fecha);
      setHora(siguienteSalida.hora);
      await cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo publicar la solicitud.');
    } finally {
      publicandoRef.current = false;
      setGuardando(false);
    }
  };

  const solicitudesFiltradas = useMemo(() => {
    if (!esConductor || !busqueda.trim()) return solicitudes;
    const consulta = busqueda.trim().toLocaleLowerCase('es-AR');
    return solicitudes.filter(solicitud =>
      coincideBusquedaSolicitud(solicitud.origen, solicitud.destino, busqueda)
      || [solicitud.evento_nombre, solicitud.evento_ubicacion]
        .filter(Boolean)
        .some(valor => String(valor).toLocaleLowerCase('es-AR').includes(consulta)),
    );
  }, [busqueda, esConductor, solicitudes]);
  const rutasAgrupadas = useMemo(
    () => agruparSolicitudesPorRuta(solicitudesFiltradas),
    [solicitudesFiltradas],
  );
  const cantidadPaginas = Math.max(1, Math.ceil(solicitudesFiltradas.length / ELEMENTOS_POR_PAGINA));
  const paginaActualSegura = Math.min(paginaActual, cantidadPaginas);
  const solicitudesPaginadas = useMemo(
    () => obtenerElementosDePagina(solicitudesFiltradas, paginaActualSegura, ELEMENTOS_POR_PAGINA),
    [paginaActualSegura, solicitudesFiltradas],
  );
  const indicePrimeroVisible = solicitudesFiltradas.length === 0
    ? 0
    : (paginaActualSegura - 1) * ELEMENTOS_POR_PAGINA + 1;
  const indiceUltimoVisible = Math.min(
    paginaActualSegura * ELEMENTOS_POR_PAGINA,
    solicitudesFiltradas.length,
  );
  const paginasVisibles = useMemo(() => {
    const maximo = 5;
    const mitad = Math.floor(maximo / 2);
    let inicio = Math.max(1, paginaActualSegura - mitad);
    const fin = Math.min(cantidadPaginas, inicio + maximo - 1);
    inicio = Math.max(1, fin - maximo + 1);
    return Array.from({ length: fin - inicio + 1 }, (_, indice) => inicio + indice);
  }, [cantidadPaginas, paginaActualSegura]);

  const cambiarPagina = useCallback((pagina: number) => {
    const siguiente = Math.max(1, Math.min(cantidadPaginas, pagina));
    setPaginaActual(siguiente);
    listaAlertasRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, [cantidadPaginas]);
  const limiteDiarioAlcanzado = !esConductor && !cargando && alertasPublicadasHoy >= 3;
  const tieneBusqueda = Boolean(esConductor && busqueda.trim());

  const renderSolicitud = useCallback(({ item: solicitud }: { item: Solicitud }) => (
    <TarjetaSolicitudViaje
      origen={solicitud.origen}
      destino={solicitud.destino}
      fechaSalida={solicitud.fecha_salida}
      pasajeroNombre={solicitud.pasajero_nombre}
      eventoNombre={solicitud.evento_nombre}
      eventoUbicacion={solicitud.evento_ubicacion}
      mostrarPasajero={esConductor}
    />
  ), [esConductor]);

  /** Retira todas las alertas propias: dejan de estar disponibles para conductores. */
  const confirmarLimpiarAlertas = useCallback(() => {
    if (esConductor || !solicitudes.length || limpiandoAlertas || cargando) return;
    Alert.alert(
      'Limpiar alertas de ruta',
      `Se van a retirar tus ${solicitudes.length} ${solicitudes.length === 1 ? 'alerta activa' : 'alertas activas'}. Los conductores dejarán de ver estos recorridos. El registro se conserva y el límite diario no se reinicia.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Limpiar alertas',
          style: 'destructive',
          onPress: () => {
            setLimpiandoAlertas(true);
            setError(null);
            void servicios.limpiarAlertasPropias()
              .then(resultado => {
                if (!montadaRef.current) return;
                setPaginaActual(1);
                setBusqueda('');
                setMensaje(
                  resultado.retiradas === 1
                    ? 'Retiraste tu alerta de ruta. Ya no está disponible para los conductores.'
                    : `Retiraste ${resultado.retiradas} alertas de ruta. Ya no están disponibles para los conductores.`,
                );
                void cargar();
              })
              .catch(e => {
                if (montadaRef.current) {
                  setError(e instanceof Error ? e.message : 'No se pudieron limpiar tus alertas.');
                }
              })
              .finally(() => {
                if (montadaRef.current) setLimpiandoAlertas(false);
              });
          },
        },
      ],
    );
  }, [cargando, esConductor, limpiandoAlertas, solicitudes.length, servicios, cargar, montadaRef]);

  const campoSeleccion = {
    minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: spacing.md, backgroundColor: colors.background, justifyContent: 'center' as const,
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <View style={{ flex: 1, paddingHorizontal: spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, gap: spacing.sm }}>
          <Pressable
            onPress={onVolver}
            accessibilityRole="button"
            accessibilityLabel="Volver"
            style={({ pressed }) => ({
              width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
              backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Icono nombre="arrow-left" tamano={20} color={colors.ink} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text style={{ color: colors.ink, fontSize: 22, lineHeight: 28, fontWeight: '800', letterSpacing: -0.5 }}>
              Alertas de ruta
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17 }}>
              {esConductor
                ? 'Consultá cuántas solicitudes hay entre ciudades de tu zona'
                : 'Tus recorridos enviados y su estado de publicación'}
            </Text>
          </View>
          <Pressable
            onPress={recargarSolicitudes}
            accessibilityRole="button"
            accessibilityLabel="Actualizar solicitudes"
            style={({ pressed }) => ({
              width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
              backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Icono nombre="refresh-cw" tamano={18} color={colors.primaryDark} />
          </Pressable>
        </View>

        <FlatList<Solicitud>
          ref={listaAlertasRef}
          data={solicitudesPaginadas}
          keyExtractor={solicitud => solicitud.id}
          renderItem={renderSolicitud}
          ListHeaderComponent={
            <>
          {!esConductor ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.sm, padding: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={{ color: colors.ink, fontSize: 13, lineHeight: 18, fontWeight: '800' }}>
                  {formularioAlertaAbierto ? 'Nueva alerta de ruta' : '¿Necesitás publicar otro recorrido?'}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 11, lineHeight: 15 }}>
                  {formularioAlertaAbierto ? 'Completá los datos del viaje que buscás.' : 'Creá otra alerta cuando necesites viajar.'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: formularioAlertaAbierto }}
                accessibilityLabel={formularioAlertaAbierto ? 'Ocultar formulario de alerta' : 'Crear una nueva alerta'}
                onPress={() => {
                  setFormularioAlertaAbierto(actual => !actual);
                  setError(null);
                  if (!formularioAlertaAbierto) setMensaje(null);
                }}
                style={({ pressed }) => ({
                  minHeight: 38,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  paddingHorizontal: spacing.sm,
                  borderRadius: radius.md,
                  backgroundColor: colors.primaryAction,
                  opacity: pressed ? 0.82 : 1,
                })}
              >
                <Icono nombre={formularioAlertaAbierto ? 'minus' : 'plus'} tamano={15} color={colors.onPrimary} />
                <Text style={{ color: colors.onPrimary, fontSize: 11, fontWeight: '800' }}>
                  {formularioAlertaAbierto ? 'Ocultar' : 'Nueva alerta'}
                </Text>
              </Pressable>
            </View>
          ) : null}
          {!esConductor && formularioAlertaAbierto ? (
            <View style={{ padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs }}>
                <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder, alignItems: 'center', justifyContent: 'center' }}>
                  <Icono nombre="map-pin" tamano={19} color={colors.primaryDark} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text style={{ color: colors.ink, fontSize: 17, lineHeight: 22, fontWeight: '800' }}>Crear una alerta de ruta</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11, lineHeight: 16 }}>Compartí tu recorrido y horario para encontrar un conductor.</Text>
                </View>
              </View>

              <View style={{ padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, gap: spacing.sm }}>
                <Text style={etiqueta}>ORIGEN</Text>
              <SelectorLocalidad
                placeholder="¿Desde dónde salís?"
                target="origen"
                value={origen}
                onSeleccionar={(localidad) => { setOrigen(localidad); setError(null); }}
                localidadesExcluir={destino ? [destino.etiqueta] : []}
                mostrarIcono={false}
              />
              <Text style={etiqueta}>DESTINO</Text>
              <View style={{ alignItems: 'flex-end', marginVertical: -spacing.xs }}>
                <Pressable
                  onPress={intercambiarRuta}
                  disabled={!origen || !destino}
                  accessibilityRole="button"
                  accessibilityLabel="Intercambiar origen y destino"
                  accessibilityHint="Invierte las localidades seleccionadas."
                  style={({ pressed }) => ({
                    minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 6,
                    paddingHorizontal: spacing.sm, borderRadius: radius.pill,
                    backgroundColor: origen && destino ? colors.primarySoft : colors.background,
                    opacity: !origen || !destino ? 0.45 : pressed ? 0.7 : 1,
                  })}
                >
                  <Icono nombre="repeat" tamano={15} color={colors.primaryDark} />
                  <Text style={{ color: colors.primaryDark, fontSize: 11, fontWeight: '800' }}>Invertir recorrido</Text>
                </Pressable>
              </View>
              <SelectorLocalidad
                placeholder="¿A dónde querés ir?"
                target="destino"
                value={destino}
                onSeleccionar={(localidad) => { setDestino(localidad); setError(null); }}
                localidadesExcluir={origen ? [origen.etiqueta] : []}
                mostrarIcono={false}
              />

              </View>

              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
                  <Text style={etiqueta}>FECHA</Text>
                  <Pressable
                    onPress={() => { setMesVisible(new Date(Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7)) - 1, 1)); setCalendarioVisible(true); }}
                    style={[campoSeleccion, { paddingHorizontal: spacing.sm, minHeight: 58 }]}
                    accessibilityRole="button"
                    accessibilityLabel={'Elegir fecha de salida: ' + fechaVisible(fecha)}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                      <Icono nombre="calendar" tamano={17} color={colors.primaryDark} />
                      <Text numberOfLines={2} style={{ flex: 1, color: colors.ink, fontSize: 12, lineHeight: 17, fontWeight: '700', textTransform: 'capitalize' }}>{fechaVisible(fecha)}</Text>
                    </View>
                  </Pressable>
                </View>
                <View style={{ width: 112, gap: spacing.xs }}>
                  <Text style={etiqueta}>HORA</Text>
                  <Pressable
                    onPress={() => { setHoraTemporal(hora); setSelectorHoraVisible(true); }}
                    style={[campoSeleccion, { paddingHorizontal: spacing.sm, minHeight: 58 }]}
                    accessibilityRole="button"
                    accessibilityLabel={'Elegir hora de salida: ' + hora}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                      <Icono nombre="clock" tamano={17} color={colors.primaryDark} />
                      <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{hora}</Text>
                    </View>
                  </Pressable>
                </View>
              </View>

              {!esConductor ? (
                <View
                  accessibilityLiveRegion="polite"
                  accessibilityLabel={cargando
                    ? 'Consultando alertas publicadas hoy'
                    : `${alertasPublicadasHoy} de 3 alertas utilizadas hoy`}
                  style={{
                    paddingHorizontal: spacing.xs,
                    paddingVertical: spacing.xs,
                    gap: spacing.xs,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
                    <Text style={{ color: limiteDiarioAlcanzado ? colors.warning : colors.textMuted, fontSize: 12, lineHeight: 18, fontWeight: '600', flex: 1 }}>
                      {limiteDiarioAlcanzado
                        ? 'Ya usaste tus 3 alertas de hoy. Podés publicar nuevamente mañana.'
                        : cargando
                          ? 'Consultando tus alertas de hoy…'
                          : 'Alertas disponibles hoy'}
                    </Text>
                    <Text style={{ color: limiteDiarioAlcanzado ? colors.warning : colors.primaryDark, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                      {alertasPublicadasHoy}/3
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 5 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    {[0, 1, 2].map(indice => (
                      <View
                        key={indice}
                        style={{
                          flex: 1,
                          height: 5,
                          borderRadius: 99,
                          backgroundColor: indice < alertasPublicadasHoy ? colors.primaryAction : colors.border,
                          opacity: cargando ? 0.55 : 1,
                        }}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
              {!salidaSeleccionada && fecha && hora ? (
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, paddingHorizontal: spacing.xs }}>
                  <Icono nombre="clock" tamano={15} color={colors.warning} />
                  <Text style={{ flex: 1, color: colors.warning, fontSize: 11, lineHeight: 16, fontWeight: '600' }}>
                    La fecha y hora elegidas ya pasaron. Seleccioná un horario futuro para publicar.
                  </Text>
                </View>
              ) : null}
              <BotonAccion
                label={guardando ? 'Publicando…' : limiteDiarioAlcanzado ? 'Límite diario alcanzado' : 'Publicar solicitud'}
                onPress={() => { void publicar(); }}
                cargando={guardando}
                disabled={guardando || limiteDiarioAlcanzado || !rutaCompleta || !salidaSeleccionada}
              />
              {mensaje ? (
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.successBg, borderWidth: 1, borderColor: colors.successSoftBorder }}>
                  <Icono nombre="check-circle" tamano={17} color={colors.success} />
                  <Text style={{ flex: 1, color: colors.success, fontSize: 12, lineHeight: 18, fontWeight: '700' }}>{mensaje}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
          {!esConductor && mensaje && !formularioAlertaAbierto ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, marginBottom: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.successBg, borderWidth: 1, borderColor: colors.successSoftBorder }}>
              <View style={{ width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
                <Icono nombre="check-circle" tamano={18} color={colors.success} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={{ color: colors.success, fontSize: 13, fontWeight: '800' }}>Alerta enviada correctamente</Text>
                <Text style={{ color: colors.success, fontSize: 11, lineHeight: 16 }}>{mensaje}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Cerrar confirmación de alerta" onPress={() => setMensaje(null)} hitSlop={8}>
                <Icono nombre="x" tamano={16} color={colors.success} />
              </Pressable>
            </View>
          ) : null}

          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={{ color: colors.ink, fontSize: 17, lineHeight: 22, fontWeight: '800' }}>
                  {esConductor ? 'Alertas disponibles' : 'Tus alertas enviadas'}
                </Text>
                {!esConductor ? (
                  <Text style={{ color: colors.textMuted, fontSize: 11, lineHeight: 16 }}>
                    Recorridos que compartiste para encontrar un conductor.
                  </Text>
                ) : null}
              </View>
              {solicitudes.length > 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                  <View style={{ minWidth: 30, height: 30, borderRadius: 10, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder }}>
                    <Text style={{ color: colors.primaryDark, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{solicitudesFiltradas.length}</Text>
                  </View>
                  {!esConductor ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={limpiandoAlertas ? 'Limpiando alertas' : 'Limpiar todas mis alertas de ruta'}
                      accessibilityHint="Retira tus alertas activas y deja de mostrarlas a los conductores."
                      accessibilityState={{ disabled: limpiandoAlertas || cargando }}
                      disabled={limpiandoAlertas || cargando}
                      onPress={confirmarLimpiarAlertas}
                      style={({ pressed }) => ({
                        minHeight: 36,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        paddingHorizontal: spacing.sm,
                        borderRadius: radius.md,
                        backgroundColor: colors.dangerBg,
                        opacity: limpiandoAlertas || cargando ? 0.5 : pressed ? 0.78 : 1,
                      })}
                    >
                      {limpiandoAlertas
                        ? <ActivityIndicator size="small" color={colors.danger} />
                        : <Icono nombre="x-circle" tamano={15} color={colors.danger} />}
                      <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '800' }}>
                        {limpiandoAlertas ? 'Limpiando' : 'Limpiar'}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>

            {!cargando && !error && esConductor ? (
              <View
                accessibilityLabel={`${solicitudesFiltradas.length} alertas agrupadas en ${rutasAgrupadas.length} recorridos`}
                style={{
                  padding: spacing.md,
                  borderRadius: radius.lg,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  gap: spacing.sm,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={{ color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '800' }}>
                      {esConductor ? 'Cantidad de alertas por recorrido' : 'Resumen de tus alertas'}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11, lineHeight: 16 }}>
                      {solicitudesFiltradas.length} {solicitudesFiltradas.length === 1 ? 'alerta' : 'alertas'} · {rutasAgrupadas.length} {rutasAgrupadas.length === 1 ? 'recorrido' : 'recorridos'}
                    </Text>
                  </View>
                  <Icono nombre="map-pin" tamano={18} color={colors.primaryDark} />
                </View>
                {rutasAgrupadas.length === 0 ? (
                  <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 18 }}>
                    Todavía no hay alertas para mostrar en este momento.
                  </Text>
                ) : null}
                {rutasAgrupadas.map(ruta => (
                  <View
                    key={`${ruta.origen.toLocaleLowerCase('es-AR')}→${ruta.destino.toLocaleLowerCase('es-AR')}`}
                    style={{
                      minHeight: 54,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.sm,
                      paddingTop: spacing.sm,
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: colors.border,
                    }}
                  >
                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                      <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 13, lineHeight: 18, fontWeight: '800' }}>
                        {ruta.origen}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <View style={{ width: 15, height: 1, backgroundColor: colors.primaryAction }} />
                        <Text numberOfLines={1} style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17 }}>
                          {ruta.destino}
                        </Text>
                      </View>
                    </View>
                    <View style={{
                      minWidth: 54,
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 6,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      backgroundColor: colors.primarySoft,
                    }}>
                      <Text style={{ color: colors.primaryDark, fontSize: 16, lineHeight: 19, fontWeight: '900', fontVariant: ['tabular-nums'] }}>
                        {ruta.cantidad}
                      </Text>
                      <Text style={{ color: colors.primaryDark, fontSize: 9, lineHeight: 12, fontWeight: '700' }}>
                        {ruta.cantidad === 1 ? 'ALERTA' : 'ALERTAS'}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}

            {esConductor && solicitudes.length > 0 ? (
              <>
                <View style={estilosSolicitudes.busqueda}>
                  <Icono nombre="search" tamano={18} color={colors.textMuted} />
                  <TextInput
                    accessibilityLabel="Buscar pedidos por origen o destino"
                    accessibilityHint="Escribí una localidad para encontrar recorridos publicados por pasajeros."
                    value={busqueda}
                    onChangeText={valor => { setBusqueda(valor); setPaginaActual(1); }}
                    placeholder="Buscar por origen o destino..."
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="search"
                    style={estilosSolicitudes.busquedaInput}
                  />
                  {busqueda.length > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Limpiar búsqueda"
                      hitSlop={8}
                      onPress={() => { setBusqueda(''); setPaginaActual(1); }}
                      style={({ pressed }) => [
                        estilosSolicitudes.busquedaLimpiar,
                        pressed && estilosSolicitudes.busquedaLimpiarPresionada,
                      ]}
                    >
                      <Icono nombre="x-circle" tamano={19} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
                {tieneBusqueda ? (
                  <Text style={estilosSolicitudes.resumenResultados} accessibilityLiveRegion="polite">
                    {solicitudesFiltradas.length} de {solicitudes.length} pedidos
                  </Text>
                ) : null}
              </>
            ) : null}

          </View>
            </>
          }
          ListEmptyComponent={
            cargando && solicitudes.length === 0 ? (
              <View style={{ minHeight: 120, alignItems: 'center', justifyContent: 'center', gap: spacing.sm }}>
                <ActivityIndicator color={colors.primary} />
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>Cargando solicitudes...</Text>
              </View>
            ) : !cargando && !error && solicitudes.length === 0 ? (
              <EstadoVacio
                icono="map-pin"
                titulo="Todavía no hay solicitudes"
                detalle={esConductor
                  ? 'Cuando un pasajero publique un pedido, aparecerá acá para que puedas revisar su recorrido.'
                  : 'Tus recorridos publicados y sus novedades aparecerán acá.'}
              />
            ) : !cargando && !error && solicitudesFiltradas.length === 0 ? (
              <EstadoVacio
                icono="search"
                titulo="No encontramos recorridos"
                detalle={`No hay pedidos que coincidan con "${busqueda.trim()}". Probá con otra localidad.`}
                accionTitulo="Limpiar búsqueda"
                onAccion={() => setBusqueda('')}
              />
            ) : undefined
          }
          ListFooterComponent={
            <>
              {error ? (
                <ErrorBanner
                  mensaje={error}
                  accionTitulo={esConductor ? 'Reintentar' : undefined}
                  onAccion={esConductor ? recargarSolicitudes : undefined}
                />
              ) : null}
              {!cargando && !error && cantidadPaginas > 1 ? (
                <View style={{
                  marginTop: spacing.md,
                  padding: spacing.sm,
                  borderRadius: radius.lg,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  gap: spacing.sm,
                }}>
                  <Text style={{
                    color: colors.textMuted,
                    fontSize: 11,
                    lineHeight: 16,
                    fontWeight: '600',
                    textAlign: 'center',
                  }}>
                    Mostrando {indicePrimeroVisible}–{indiceUltimoVisible} de {solicitudesFiltradas.length} alertas
                  </Text>
                  <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: spacing.xs,
                    flexWrap: 'wrap',
                  }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Ir a la página anterior"
                      accessibilityState={{ disabled: paginaActualSegura === 1 }}
                      disabled={paginaActualSegura === 1}
                      onPress={() => cambiarPagina(paginaActualSegura - 1)}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: radius.md,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: paginaActualSegura === 1 ? colors.background : colors.primarySoft,
                        opacity: paginaActualSegura === 1 ? 0.45 : 1,
                      }}
                    >
                      <Icono nombre="chevron-left" tamano={17} color={colors.primaryDark} />
                    </Pressable>
                    {paginasVisibles.map(pagina => {
                      const seleccionada = pagina === paginaActualSegura;
                      return (
                        <Pressable
                          key={pagina}
                          accessibilityRole="button"
                          accessibilityLabel={`Ir a la página ${pagina}`}
                          accessibilityState={{ selected: seleccionada }}
                          onPress={() => cambiarPagina(pagina)}
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: radius.md,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: seleccionada ? colors.primaryAction : colors.background,
                            borderWidth: 1,
                            borderColor: seleccionada ? colors.primaryAction : colors.border,
                          }}
                        >
                          <Text style={{
                            color: seleccionada ? colors.onPrimary : colors.ink,
                            fontSize: 12,
                            fontWeight: '800',
                            fontVariant: ['tabular-nums'],
                          }}>
                            {pagina}
                          </Text>
                        </Pressable>
                      );
                    })}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Ir a la página siguiente"
                      accessibilityState={{ disabled: paginaActualSegura === cantidadPaginas }}
                      disabled={paginaActualSegura === cantidadPaginas}
                      onPress={() => cambiarPagina(paginaActualSegura + 1)}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: radius.md,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: paginaActualSegura === cantidadPaginas ? colors.background : colors.primarySoft,
                        opacity: paginaActualSegura === cantidadPaginas ? 0.45 : 1,
                      }}
                    >
                      <Icono nombre="chevron-right" tamano={17} color={colors.primaryDark} />
                    </Pressable>
                  </View>
                  <Text style={{
                    color: colors.textMuted,
                    fontSize: 10,
                    lineHeight: 14,
                    textAlign: 'center',
                  }}>
                    Página {paginaActualSegura} de {cantidadPaginas}
                  </Text>
                </View>
              ) : null}
            </>
          }
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator
          nestedScrollEnabled
          refreshControl={<RefreshControl refreshing={cargando} onRefresh={recargarSolicitudes} tintColor={colors.primary} />}
          contentContainerStyle={{ flexGrow: 1, paddingBottom: spacing.xl, gap: spacing.md }}
          initialNumToRender={6}
          maxToRenderPerBatch={5}
          updateCellsBatchingPeriod={50}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
        />
      </View>

      <Modal visible={calendarioVisible} transparent animationType="fade" onRequestClose={() => setCalendarioVisible(false)}>
        <View style={modalFondo}>
          <View style={modalTarjeta}>
            <View style={modalEncabezado}>
              <Text style={modalTitulo}>Elegir fecha</Text>
              <Pressable onPress={() => setCalendarioVisible(false)}><Icono nombre="x" tamano={21} color={colors.ink} /></Pressable>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md }}>
              <Pressable onPress={() => cambiarMes(-1)} disabled={mesVisible.getFullYear() === new Date().getFullYear() && mesVisible.getMonth() === new Date().getMonth()} style={botonMes}>
                <Icono nombre="chevron-left" tamano={20} color={colors.ink} />
              </Pressable>
              <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '800', textTransform: 'capitalize' }}>{nombreMes(mesVisible)}</Text>
              <Pressable onPress={() => cambiarMes(1)} style={botonMes}><Icono nombre="chevron-right" tamano={20} color={colors.ink} /></Pressable>
            </View>
            <View style={rejilla}>
              {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(dia => <Text key={dia} style={diaSemana}>{dia}</Text>)}
              {diasCalendario.map((dia, indice) => {
                if (!dia) return <View key={`vacio-${indice}`} style={celdaDia} />;
                const valor = fechaLocalISO(new Date(mesVisible.getFullYear(), mesVisible.getMonth(), dia));
                const deshabilitado = valor < fechaHoy();
                const seleccionado = valor === fecha;
                return (
                  <Pressable key={valor} disabled={deshabilitado} onPress={() => elegirFecha(dia)} style={[celdaDia, seleccionado && diaSeleccionado, deshabilitado && { opacity: 0.25 }]}>
                    <Text style={{ color: seleccionado ? colors.onPrimary : colors.ink, fontWeight: seleccionado ? '800' : '500' }}>{dia}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable onPress={() => setCalendarioVisible(false)} style={botonListo}><Text style={{ color: colors.onPrimary, fontWeight: '800' }}>Confirmar fecha</Text></Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={selectorHoraVisible} transparent animationType="fade" onRequestClose={() => setSelectorHoraVisible(false)}>
        <View style={modalFondo}>
          <View style={modalTarjeta}>
            <View style={modalEncabezado}>
              <Text style={modalTitulo}>Elegir hora de salida</Text>
              <Pressable onPress={() => setSelectorHoraVisible(false)}><Icono nombre="x" tamano={21} color={colors.ink} /></Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.lg, justifyContent: 'center', marginVertical: spacing.lg }}>
              <View style={{ flex: 1, gap: spacing.xs }}>
                <Text style={[etiqueta, { textAlign: 'center' }]}>HORA</Text>
                <ScrollView style={{ height: 190 }} showsVerticalScrollIndicator={false}>
                  {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map(valor => (
                    <Pressable key={valor} onPress={() => setHoraTemporal(`${valor}:${horaTemporal.slice(3, 5)}`)} style={[opcionHora, horaTemporal.slice(0, 2) === valor && opcionHoraActiva]}>
                      <Text style={{ color: horaTemporal.slice(0, 2) === valor ? colors.primary : colors.ink, fontWeight: '700', textAlign: 'center' }}>{valor}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
              <View style={{ flex: 1, gap: spacing.xs }}>
                <Text style={[etiqueta, { textAlign: 'center' }]}>MINUTOS</Text>
                {['00', '15', '30', '45'].map(valor => (
                  <Pressable key={valor} onPress={() => setHoraTemporal(`${horaTemporal.slice(0, 2)}:${valor}`)} style={[opcionHora, horaTemporal.slice(3, 5) === valor && opcionHoraActiva]}>
                    <Text style={{ color: horaTemporal.slice(3, 5) === valor ? colors.primary : colors.ink, fontWeight: '700', textAlign: 'center' }}>{valor}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <Pressable onPress={() => { setHora(horaTemporal); setSelectorHoraVisible(false); }} style={botonListo}><Text style={{ color: colors.onPrimary, fontWeight: '800' }}>Confirmar hora · {horaTemporal}</Text></Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const etiqueta = { color: colors.textMuted, fontSize: 11, fontWeight: '800' as const, letterSpacing: 0.6, marginTop: spacing.xs };
const modalFondo = { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center' as const, padding: spacing.lg };
const modalTarjeta = { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg };
const modalEncabezado = { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, marginBottom: spacing.lg };
const modalTitulo = { color: colors.ink, fontSize: 18, fontWeight: '800' as const };
const botonMes = { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.background, alignItems: 'center' as const, justifyContent: 'center' as const };
const rejilla = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, justifyContent: 'flex-start' as const };
const diaSemana = { width: '14.2857%' as const, textAlign: 'center' as const, color: colors.textMuted, fontWeight: '800' as const, paddingVertical: spacing.sm };
const celdaDia = { width: '14.2857%' as const, height: 42, alignItems: 'center' as const, justifyContent: 'center' as const };
const diaSeleccionado = { backgroundColor: colors.primaryAction, borderRadius: radius.pill };
const botonListo = { minHeight: 48, borderRadius: radius.md, backgroundColor: colors.primaryAction, alignItems: 'center' as const, justifyContent: 'center' as const, marginTop: spacing.md };
const opcionHora = { minHeight: 40, borderRadius: radius.md, justifyContent: 'center' as const, backgroundColor: colors.background };
const opcionHoraActiva = { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary };
