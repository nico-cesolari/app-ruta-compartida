// Archivo: mobile/src/modules/reservas/presentation/components/ConductorSolicitudesPanel.tsx

import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Dispatch, SetStateAction } from 'react';
import type {
  EncuentroPasajeroBodyDto,
  PasajeroReservaDto,
  SolicitudDto,
} from '../../data/dto/ReservasDtos';
import type { ViajeDto } from '../../../viajes';
import type { ServiciosReservasPantalla } from '../ServiciosReservasPantalla';

import { useGestionSolicitudesConductor } from '../hooks/useGestionSolicitudesConductor';
import { Avatar } from '../../../../presentation/components/Avatar';
import { Icono } from '../../../../presentation/components/Icono';
import { useTema } from '../../../../presentation/context/TemaContext';
import { TarjetaSolicitudesViaje } from './TarjetaSolicitudesViaje';
import { radius as radiosReservas, obtenerColoresSolicitudes } from '../../../../core/theme/design-system';
import type { ColoresSolicitudes } from '../../../../core/theme/design-system';

type SolicitudConResumen = SolicitudDto & {
  viajeResumen: string;
};

type Seccion = 'solicitudes' | 'confirmados';

interface Props {
  solicitudes: SolicitudConResumen[];
  viajes: ViajeDto[];
  onDetalleChange?: (abierto: boolean, volver?: () => void, vista?: 'solicitud' | 'confirmados') => void;
  actualizarSolicitudes: Dispatch<SetStateAction<SolicitudConResumen[]>>;
  busqueda?: string;
  servicios: Pick<
    ServiciosReservasPantalla,
    | 'decidirSolicitudIndividual'
    | 'proponerCantidadParcial'
    | 'guardarEncuentrosPasajeros'
    | 'cancelarSolicitudConductor'
    | 'invalidarCache'
  >;
  recargar: () => Promise<unknown>;
  onAbrirChatDeViaje?: (viajeId: string, nombreContacto?: string) => void;
}

type AccionPendiente = {
  tipo: 'rechazar' | 'cancelar';
  solicitud: SolicitudConResumen;
} | null;

type ColoresPanelSolicitudes = {
  fondo: string;
  superficie: string;
  principal: string;
  secundario: string;
  azul: string;
  azulSuave: string;
  exito: string;
  exitoSuave: string;
  pendiente: string;
  pendienteSuave: string;
  neutro: string;
  neutroSuave: string;
  peligro: string;
  borde: string;
  celda: string;
  blanco: string;
  avatarFondo: string;
  avatarTexto: string;
  rejectBackground: string;
  sombra: string;
  opacidadSombra: number;
  overlay: string;
  acento: string;
  aceptarTexto: string;
};

function adaptarColoresPanelSolicitudes(p: ColoresSolicitudes): ColoresPanelSolicitudes {
  return {
    fondo: p.background,
    superficie: p.surface,
    principal: p.textPrimary,
    secundario: p.textSecondary,
    azul: p.accentDark,
    azulSuave: p.travelIdleBackground,
    exito: p.accentDark,
    exitoSuave: p.travelIdleBackground,
    pendiente: p.accentDark,
    pendienteSuave: p.travelPendingBackground,
    neutro: p.textSecondary,
    neutroSuave: p.idleChipBackground,
    peligro: p.rejectText,
    borde: p.divider,
    celda: p.background,
    blanco: p.surface,
    avatarFondo: p.avatarBackground,
    avatarTexto: p.avatarText,
    rejectBackground: p.rejectBackground,
    sombra: p.shadowColor,
    opacidadSombra: p.shadowOpacity,
    overlay: p.overlay,
    acento: p.acceptBackground,
    aceptarTexto: p.acceptText,
  };
}

function useColoresYEstilosPanelSolicitudes() {
  const { oscuro } = useTema();
  const paletaBase = obtenerColoresSolicitudes(oscuro);
  const C = useMemo(() => adaptarColoresPanelSolicitudes(paletaBase), [paletaBase]);
  const styles = useMemo(() => crearEstilosPanelSolicitudes(C), [C]);
  return { C, styles };
}

function obtenerHora(fecha?: string | null): string {
  if (!fecha) return '';
  return fecha.match(/[T ](\d{2}:\d{2})/)?.[1] ?? '';
}

function obtenerPasajeros(solicitud: SolicitudDto): PasajeroReservaDto[] {
  if (solicitud.pasajeros?.length) return solicitud.pasajeros;

  return [{
    usuario_id: solicitud.pasajero_id,
    nombre: solicitud.pasajero_nombre || 'Pasajero',
    apellido: '',
    nombre_completo: solicitud.pasajero_nombre || 'Pasajero',
  }];
}

function nombrePasajero(pasajero: PasajeroReservaDto): string {
  return pasajero.nombre_completo?.trim()
    || `${pasajero.nombre ?? ''} ${pasajero.apellido ?? ''}`.trim()
    || 'Pasajero';
}

function construirEncuentrosIniciales(
  solicitud: SolicitudDto,
  viaje: ViajeDto | undefined,
): EncuentroPasajeroBodyDto[] {
  const pasajeros = obtenerPasajeros(solicitud);

  return pasajeros.map((_, indice) => {
    const guardado = solicitud.encuentros?.find(
      encuentro => encuentro.pasajero_indice === indice,
    );

    return {
      pasajero_indice: indice,
      punto_encuentro: guardado?.punto_encuentro
        || solicitud.punto_encuentro
        || viaje?.origen
        || '',
      hora_encuentro: guardado?.hora_encuentro
        || obtenerHora(solicitud.fecha_salida || viaje?.fecha_salida),
      ...(guardado?.latitud != null ? { latitud: guardado.latitud } : {}),
      ...(guardado?.longitud != null ? { longitud: guardado.longitud } : {}),
    };
  });
}

function fechaVisible(fecha?: string): string {
  if (!fecha) return 'Fecha no disponible';

  const valor = new Date(fecha);
  if (Number.isNaN(valor.getTime())) return 'Fecha no disponible';

  return valor.toLocaleDateString('es-AR', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  });
}

function normalizarBusqueda(valor: string): string {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR').trim();
}

function claveDiaViaje(valor?: string | null): string {
  if (!valor) return 'sin-fecha';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'sin-fecha';
  return `${fecha.getFullYear()}-${fecha.getMonth()}-${fecha.getDate()}`;
}

function etiquetaDiaViaje(valor?: string | null): string {
  if (!valor) return 'Fecha no disponible';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Fecha no disponible';
  return fecha.toLocaleDateString('es-AR', {
    weekday: 'short', day: 'numeric', month: 'short',
  }).replace(',', '').replace(/\./g, '').replace(/^./, letra => letra.toLocaleUpperCase('es-AR'));
}


export function ConductorSolicitudesPanel({
  solicitudes,
  viajes,
  actualizarSolicitudes,
  servicios,
  recargar,
  onAbrirChatDeViaje,
  onDetalleChange,
  busqueda = '',
}: Props) {
  const { C, styles } = useColoresYEstilosPanelSolicitudes();
  const [seccion, setSeccion] = useState<Seccion>('solicitudes');
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [encuentrosEditables, setEncuentrosEditables] =
    useState<EncuentroPasajeroBodyDto[]>([]);
  const [indicesEncuentroEditando, setIndicesEncuentroEditando] =
    useState<Set<number>>(() => new Set());
  const [accionPendiente, setAccionPendiente] = useState<AccionPendiente>(null);
  const [motivo, setMotivo] = useState('');
  const [editorPropuestaVisible, setEditorPropuestaVisible] = useState(false);
  const [cantidadPropuesta, setCantidadPropuesta] = useState('');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const [viajesExpandidos, setViajesExpandidos] = useState<Set<string>>(() => new Set());
  const [viajeConfirmadosId, setViajeConfirmadosId] = useState<string | null>(null);
  const [seccionAnteriorDetalle, setSeccionAnteriorDetalle] = useState<Seccion>('solicitudes');
  const gestion = useGestionSolicitudesConductor({
    solicitudes,
    actualizarSolicitudes,
    servicios,
    recargar,
  });

  const viajesPorId = useMemo(
    () => new Map(viajes.map(viaje => [viaje.id, viaje])),
    [viajes],
  );

  const agrupadas = useMemo(() => {
    const grupos = new Map<string, {
      viaje: ViajeDto | undefined;
      solicitudes: SolicitudConResumen[];
    }>();

    viajes.forEach(viaje => {
      grupos.set(viaje.id, {
        viaje,
        solicitudes: [],
      });
    });

    solicitudes.forEach(solicitud => {
      let grupo = grupos.get(solicitud.viaje_id);

      if (!grupo) {
        grupo = {
          viaje: viajesPorId.get(solicitud.viaje_id),
          solicitudes: [],
        };
        grupos.set(solicitud.viaje_id, grupo);
      }

      grupo.solicitudes.push(solicitud);
    });

    return Array.from(grupos.entries())
      .map(([id, grupo]) => ({ id, ...grupo }))
      .sort((a, b) => {
        const aTienePendientes = a.solicitudes.some(solicitud => solicitud.estado === 'pendiente');
        const bTienePendientes = b.solicitudes.some(solicitud => solicitud.estado === 'pendiente');
        if (aTienePendientes !== bTienePendientes) return aTienePendientes ? -1 : 1;
        const aFecha = new Date(a.viaje?.fecha_salida_local || a.viaje?.fecha_salida || 0).getTime();
        const bFecha = new Date(b.viaje?.fecha_salida_local || b.viaje?.fecha_salida || 0).getTime();
        return aFecha - bFecha;
      });
  }, [solicitudes, viajes, viajesPorId]);

  const consultaNormalizada = normalizarBusqueda(busqueda);
  const gruposVisibles = useMemo(() => agrupadas.filter(grupo => {
    if (!grupo.viaje) return false;
    if (!consultaNormalizada) return true;
    const ruta = `${grupo.viaje.origen} ${grupo.viaje.destino} ${grupo.solicitudes[0]?.viajeResumen ?? ''}`;
    const coincideRuta = normalizarBusqueda(ruta).includes(consultaNormalizada);
    const coincidePasajero = grupo.solicitudes.some(solicitud => {
      const nombres = [solicitud.pasajero_nombre ?? '', ...obtenerPasajeros(solicitud).map(nombrePasajero)];
      return nombres.some(nombre => normalizarBusqueda(nombre).includes(consultaNormalizada));
    });
    return coincideRuta || coincidePasajero;
  }), [agrupadas, consultaNormalizada]);

  const confirmadas = solicitudes.filter(s => s.estado === 'aceptada');
  const confirmadasVisibles = viajeConfirmadosId
    ? confirmadas.filter(solicitud => solicitud.viaje_id === viajeConfirmadosId)
    : confirmadas;
  const hayPendientesVisibles = gruposVisibles.some(grupo => {
    const ruta = `${grupo.viaje?.origen ?? ''} ${grupo.viaje?.destino ?? ''} ${grupo.solicitudes[0]?.viajeResumen ?? ''}`;
    const coincideRuta = !consultaNormalizada || normalizarBusqueda(ruta).includes(consultaNormalizada);
    return grupo.solicitudes.some(solicitud => solicitud.estado === 'pendiente' && (
      coincideRuta || [solicitud.pasajero_nombre ?? '', ...obtenerPasajeros(solicitud).map(nombrePasajero)]
        .some(nombre => normalizarBusqueda(nombre).includes(consultaNormalizada))
    ));
  });
  const cantidadesPorDia = useMemo(() => {
    const cantidades = new Map<string, number>();
    gruposVisibles.forEach(grupo => {
      const fecha = grupo.viaje?.fecha_salida_local || grupo.viaje?.fecha_salida;
      const clave = claveDiaViaje(fecha);
      cantidades.set(clave, (cantidades.get(clave) ?? 0) + 1);
    });
    return cantidades;
  }, [gruposVisibles]);

  const solicitudActual = detalleId
    ? solicitudes.find(s => s.id === detalleId) ?? null
    : null;

  const pasajerosActuales = solicitudActual
    ? obtenerPasajeros(solicitudActual)
    : [];

  const procesandoActual = solicitudActual
    ? gestion.procesandoIds.has(solicitudActual.id)
    : false;

  function alternarViaje(viajeId: string) {
    setViajesExpandidos(actuales => {
      const siguientes = new Set(actuales);
      if (siguientes.has(viajeId)) siguientes.delete(viajeId);
      else siguientes.add(viajeId);
      return siguientes;
    });
  }

  function volverDesdeConfirmados() {
    setSeccion('solicitudes');
    setViajeConfirmadosId(null);
    setMensaje(null);
    onDetalleChange?.(false);
  }

  function abrirVistaConfirmados(viajeId: string) {
    setViajeConfirmadosId(viajeId);
    setSeccion('confirmados');
    setSeccionAnteriorDetalle('solicitudes');
    onDetalleChange?.(true, volverDesdeConfirmados, 'confirmados');
  }

  function abrirDetalle(solicitud: SolicitudConResumen, seccionOrigen: Seccion = seccion) {
    setSeccion(seccionOrigen);
    setSeccionAnteriorDetalle(seccionOrigen);
    const viaje = viajesPorId.get(solicitud.viaje_id);

    setEncuentrosEditables(
      construirEncuentrosIniciales(solicitud, viaje),
    );
    setIndicesEncuentroEditando(new Set());
    setDetalleId(solicitud.id);
    setEditorPropuestaVisible(false);
    setCantidadPropuesta('');
    onDetalleChange?.(true, volverALista, seccionOrigen === 'confirmados' ? 'confirmados' : 'solicitud');
    setMensaje(null);
    gestion.limpiarError();
  }

  function volverALista() {
    setIndicesEncuentroEditando(new Set());
    setDetalleId(null);
    setEditorPropuestaVisible(false);
    setMensaje(null);
    setSeccion(seccionAnteriorDetalle);
    if (seccionAnteriorDetalle === 'confirmados') {
      onDetalleChange?.(true, volverDesdeConfirmados, 'confirmados');
    } else {
      onDetalleChange?.(false);
    }
  }

  function cambiarEncuentro(
    indice: number,
    campo: 'punto_encuentro' | 'hora_encuentro',
    valor: string,
  ) {
    setEncuentrosEditables(actuales =>
      actuales.map(encuentro =>
        encuentro.pasajero_indice === indice
          ? { ...encuentro, [campo]: valor }
          : encuentro,
      ),
    );
  }

  function alternarEdicionEncuentro(indice: number) {
    setIndicesEncuentroEditando(actuales => {
      const siguientes = new Set(actuales);
      if (siguientes.has(indice)) {
        siguientes.delete(indice);
      } else {
        siguientes.add(indice);
      }
      return siguientes;
    });
  }

  async function aceptarDesdeLista(solicitud: SolicitudConResumen) {
    const encuentros = construirEncuentrosIniciales(
      solicitud,
      viajesPorId.get(solicitud.viaje_id),
    );

    if (encuentros.some(
      encuentro => !encuentro.punto_encuentro.trim()
        || !encuentro.hora_encuentro.trim(),
    )) {
      abrirDetalle(solicitud);
      setMensaje('Completá los encuentros antes de aceptar.');
      return;
    }

    const resultado = await gestion.aceptarDesdeLista(
      solicitud,
      encuentros,
    );

    setMensaje(
      resultado.ok
        ? 'Reserva confirmada.'
        : resultado.error || 'No se pudo aceptar la solicitud.',
    );
  }

  async function aceptarDesdeDetalle() {
    if (!solicitudActual) return;

    const resultado = await gestion.aceptarDesdeDetalle(
      solicitudActual,
      encuentrosEditables,
    );

    if (resultado.ok) {
      setDetalleId(null);
      setViajeConfirmadosId(solicitudActual.viaje_id);
      setSeccion('confirmados');
      setSeccionAnteriorDetalle('solicitudes');
      onDetalleChange?.(true, volverDesdeConfirmados, 'confirmados');
      setMensaje('Reserva confirmada correctamente.');
    } else {
      setMensaje(resultado.error || 'No se pudo aceptar la solicitud.');
    }
  }

  function abrirEditorPropuesta() {
    if (!solicitudActual || solicitudActual.cantidad_asientos < 2) return;

    setCantidadPropuesta(
      String(Math.max(1, solicitudActual.cantidad_asientos - 1)),
    );
    setEditorPropuestaVisible(true);
    setMensaje(null);
  }

  async function enviarPropuestaParcial() {
    if (!solicitudActual) return;

    const cantidad = Number(cantidadPropuesta.trim());

    if (
      !Number.isInteger(cantidad)
      || cantidad < 1
      || cantidad >= solicitudActual.cantidad_asientos
    ) {
      setMensaje(
        'La cantidad ofrecida debe ser menor que la solicitada y mayor que cero.',
      );
      return;
    }

    const resultado = await gestion.proponerParcial(
      solicitudActual,
      cantidad,
    );

    if (resultado.ok) {
      setEditorPropuestaVisible(false);
      setMensaje(
        `Propuesta de ${cantidad} ${
          cantidad === 1 ? 'asiento' : 'asientos'
        } enviada. Esperando confirmación del organizador.`,
      );
    } else {
      setMensaje(
        resultado.error || 'No se pudo enviar la propuesta.',
      );
    }
  }

  async function guardarEncuentros() {
    if (!solicitudActual) return;

    const resultado = await gestion.guardarEncuentros(
      solicitudActual,
      encuentrosEditables,
    );

    setMensaje(
      resultado.ok
        ? 'Encuentros actualizados.'
        : resultado.error || 'No se pudieron guardar los cambios.',
    );
  }

  async function confirmarAccion() {
    if (!accionPendiente) return;

    const { tipo, solicitud } = accionPendiente;
    const resultado = tipo === 'rechazar'
      ? await gestion.rechazar(solicitud, motivo)
      : await gestion.cancelar(solicitud, motivo);

    if (resultado.ok) {
      setAccionPendiente(null);
      setMotivo('');

      if (detalleId === solicitud.id) {
        setDetalleId(null);
        setSeccion(seccionAnteriorDetalle);
        if (seccionAnteriorDetalle === 'confirmados') {
          onDetalleChange?.(true, volverDesdeConfirmados, 'confirmados');
        } else {
          onDetalleChange?.(false);
        }
      }

      setMensaje(
        tipo === 'rechazar'
          ? 'Solicitud rechazada.'
          : 'Reserva cancelada y asientos liberados.',
      );
    } else {
      setMensaje(resultado.error || 'No se pudo completar la acción.');
    }
  }

  function abrirConfirmacion(
    tipo: 'rechazar' | 'cancelar',
    solicitud: SolicitudConResumen,
  ) {
    setMotivo('');
    setAccionPendiente({ tipo, solicitud });
  }

  function abrirEdicionConfirmada(solicitud: SolicitudConResumen) {
    setViajeConfirmadosId(solicitud.viaje_id);
    abrirDetalle(solicitud, 'confirmados');
  }

  const rutaActual = solicitudActual
    ? solicitudActual.viajeResumen
      || `${solicitudActual.origen ?? ''} → ${solicitudActual.destino ?? ''}`
    : '';

  const viajeActual = solicitudActual
    ? viajesPorId.get(solicitudActual.viaje_id)
    : undefined;

  if (solicitudActual) {
    return (
      <View style={styles.panel}>
        <View style={styles.detalleCabecera}>
          <Avatar
            nombre={solicitudActual.pasajero_nombre || 'Pasajero'}
            foto={solicitudActual.pasajero_foto || undefined}
            tamano={56}
            fondoRespaldo={C.avatarFondo}
            colorInicial={C.avatarTexto}
          />

          <View style={styles.detalleCabeceraDatos}>
            <Text style={styles.nombreGrande}>
              {solicitudActual.pasajero_nombre || 'Pasajero'}
            </Text>

            <Text style={styles.textoSecundario}>
              {solicitudActual.cantidad_asientos}{' '}
              {solicitudActual.cantidad_asientos === 1 ? 'asiento' : 'asientos'}
              {' · '}
              Recibida {fechaVisible(solicitudActual.creado)}
            </Text>
          </View>

          <EstadoPill estado={solicitudActual.estado} />
        </View>
        <TarjetaRuta
          ruta={rutaActual}
          fecha={solicitudActual.fecha_salida || viajeActual?.fecha_salida}
        />

        <Text style={styles.seccionTitulo}>Pasajeros y encuentros</Text>

        {pasajerosActuales.map((pasajero, indice) => {
          const esTitular = pasajero.usuario_id === solicitudActual.pasajero_id;
          const encuentro = encuentrosEditables.find(
            item => item.pasajero_indice === indice,
          );

          return (
            <View key={`${pasajero.usuario_id ?? 'invitado'}-${indice}`} style={styles.pasajeroCard}>
              <View style={styles.pasajeroTituloFila}>
                <Avatar
                  nombre={nombrePasajero(pasajero)}
                  foto={esTitular ? solicitudActual.pasajero_foto || undefined : undefined}
                  tamano={36}
                  fondoRespaldo={C.avatarFondo}
                  colorInicial={C.avatarTexto}
                />

                <View style={styles.pasajeroDatos}>
                  <Text style={styles.pasajeroNombre}>
                    {nombrePasajero(pasajero)}
                  </Text>
                  <Text style={styles.pasajeroTipo}>
                    {esTitular ? 'TITULAR' : pasajero.usuario_id ? 'ACOMPAÑANTE' : 'PASAJERO'}
                  </Text>
                </View>
              </View>

              {indicesEncuentroEditando.has(indice) ? (
                <View style={styles.puntoEncuentroEdicion}>
                  <Text style={styles.label}>PUNTO DE ENCUENTRO</Text>
                  <TextInput
                    value={encuentro?.punto_encuentro ?? ''}
                    onChangeText={valor => cambiarEncuentro(indice, 'punto_encuentro', valor)}
                    placeholder="Dirección o lugar de encuentro"
                    placeholderTextColor={C.secundario}
                    style={styles.input}
                    editable={!procesandoActual}
                    maxLength={240}
                  />

                  <Text style={styles.label}>HORARIO</Text>
                  <TextInput
                    value={encuentro?.hora_encuentro ?? ''}
                    onChangeText={valor => cambiarEncuentro(indice, 'hora_encuentro', valor)}
                    placeholder="HH:MM"
                    placeholderTextColor={C.secundario}
                    style={[styles.input, styles.inputHora]}
                    keyboardType="numbers-and-punctuation"
                    editable={!procesandoActual}
                    maxLength={5}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Listo con el punto de encuentro de ${nombrePasajero(pasajero)}`}
                    disabled={procesandoActual}
                    onPress={() => alternarEdicionEncuentro(indice)}
                    style={({ pressed }) => [
                      styles.puntoEncuentroCambiar,
                      styles.puntoEncuentroListo,
                      (pressed || procesandoActual) && styles.botonPresionado,
                    ]}
                  >
                    <Text style={styles.puntoEncuentroCambiarTexto}>Listo</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.puntoEncuentroResumen}>
                  <Text style={styles.label}>PUNTO DE ENCUENTRO</Text>
                  <View style={styles.puntoEncuentroFila}>
                    <View style={styles.puntoEncuentroLugar}>
                      <Icono nombre="map-pin" tamano={16} color={C.azul} />
                      <Text style={styles.puntoEncuentroLugarTexto}>
                        {encuentro?.punto_encuentro?.trim() || 'A definir'}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Cambiar punto de encuentro de ${nombrePasajero(pasajero)}`}
                      accessibilityHint="Permite modificar el lugar y el horario de encuentro."
                      accessibilityState={{ expanded: false }}
                      disabled={procesandoActual}
                      onPress={() => alternarEdicionEncuentro(indice)}
                      style={({ pressed }) => [
                        styles.puntoEncuentroCambiar,
                        (pressed || procesandoActual) && styles.botonPresionado,
                      ]}
                    >
                      <Text style={styles.puntoEncuentroCambiarTexto}>Cambiar</Text>
                    </Pressable>
                  </View>
                  <View style={styles.puntoEncuentroHora}>
                    <Icono nombre="clock" tamano={15} color={C.secundario} />
                    <Text style={styles.puntoEncuentroHoraEtiqueta}>Hora de encuentro</Text>
                    <Text style={styles.puntoEncuentroHoraValor}>
                      {encuentro?.hora_encuentro?.trim() || 'A coordinar'}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          );
        })}

        {mensaje || gestion.errorAccion ? (
          <Text style={styles.mensajeEstado}>
            {gestion.errorAccion || mensaje}
          </Text>
        ) : null}

        <View style={styles.accionesDetalle}>
          {solicitudActual.estado === 'pendiente'
            && !solicitudActual.propuesta_cantidad_asientos ? (
            <>
              <AccionBoton
                texto="Rechazar"
                variante="peligro"
                onPress={() => abrirConfirmacion('rechazar', solicitudActual)}
                disabled={procesandoActual}
              />
              <AccionBoton
                texto="Aceptar solicitud"
                variante="primario"
                onPress={() => { void aceptarDesdeDetalle(); }}
                disabled={procesandoActual}
                cargando={procesandoActual}
              />
            </>
          ) : null}

          {solicitudActual.estado === 'aceptada' ? (
            <AccionBoton
              texto="Guardar encuentros"
              variante="primario"
              onPress={() => { void guardarEncuentros(); }}
              disabled={procesandoActual}
              cargando={procesandoActual}
            />
          ) : null}
        </View>

        {solicitudActual.estado === 'pendiente'
          && !solicitudActual.propuesta_cantidad_asientos
          && solicitudActual.cantidad_asientos > 1 ? (
          <View style={{ marginTop: 10 }}>
            <AccionBoton
              texto="Proponer menos asientos"
              variante="secundario"
              onPress={abrirEditorPropuesta}
              disabled={procesandoActual}
            />
          </View>
        ) : null}

        {solicitudActual.estado === 'pendiente'
          && solicitudActual.propuesta_cantidad_asientos ? (
          <Text style={[styles.mensajeEstado, { marginTop: 10 }]}>
            Propuesta enviada: {solicitudActual.propuesta_cantidad_asientos}{' '}
            {solicitudActual.propuesta_cantidad_asientos === 1
              ? 'asiento'
              : 'asientos'}. Esperando que el organizador confirme quiénes viajan.
          </Text>
        ) : null}

        {editorPropuestaVisible && solicitudActual.estado === 'pendiente' ? (
          <View
            style={{
              marginTop: 14,
              padding: 14,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: C.borde,
              backgroundColor: C.celda,
              gap: 10,
            }}
          >
            <Text style={styles.label}>CANTIDAD DE ASIENTOS OFRECIDOS</Text>
            <Text style={styles.textoSecundario}>
              La solicitud original es de {solicitudActual.cantidad_asientos}{' '}
              {solicitudActual.cantidad_asientos === 1 ? 'asiento' : 'asientos'}.
              El organizador elegirá quiénes viajan.
            </Text>
            <TextInput
              value={cantidadPropuesta}
              onChangeText={setCantidadPropuesta}
              keyboardType="number-pad"
              maxLength={2}
              selectTextOnFocus
              placeholder="Cantidad"
              placeholderTextColor={C.secundario}
              style={styles.input}
              editable={!procesandoActual}
              accessibilityLabel="Cantidad de asientos ofrecidos"
            />
            <View style={styles.accionesDetalle}>
              <AccionBoton
                texto="Volver"
                variante="secundario"
                onPress={() => setEditorPropuestaVisible(false)}
                disabled={procesandoActual}
              />
              <AccionBoton
                texto="Enviar propuesta"
                variante="primario"
                onPress={() => { void enviarPropuestaParcial(); }}
                disabled={procesandoActual}
                cargando={procesandoActual}
              />
            </View>
          </View>
        ) : null}

        {solicitudActual.estado === 'aceptada' ? (
          <View style={styles.accionesSecundarias}>
            {onAbrirChatDeViaje ? (
              <AccionBoton
                texto="Abrir chat con titular"
                variante="secundario"
                onPress={() => onAbrirChatDeViaje(
                  solicitudActual.viaje_id,
                  solicitudActual.pasajero_nombre || undefined,
                )}
              />
            ) : null}

            <AccionBoton
              texto="Cancelar reserva"
              variante="peligro"
              onPress={() => abrirConfirmacion('cancelar', solicitudActual)}
            />
          </View>
        ) : null}

        <Modal
          visible={accionPendiente !== null}
          transparent
          animationType="none"
          onRequestClose={() => setAccionPendiente(null)}
        >
          <View style={styles.modalFondo}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setAccionPendiente(null)}
              accessibilityRole="button"
              accessibilityLabel="Cerrar confirmación"
            />

            <KeyboardAvoidingView
              pointerEvents="box-none"
              style={styles.modalTeclado}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              keyboardVerticalOffset={0}
            >
              <View
                style={[
                  styles.modal,
                  { paddingBottom: Math.max(insets.bottom, 20) },
                ]}
              >
                <ScrollView
                  style={styles.modalScroll}
                  contentContainerStyle={styles.modalScrollContenido}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                  showsVerticalScrollIndicator={false}
                >
                  <Text style={styles.modalTitulo}>
                    {accionPendiente?.tipo === 'rechazar'
                      ? '¿Rechazar esta solicitud?'
                      : '¿Cancelar esta reserva?'}
                  </Text>

                  <Text style={styles.textoSecundario}>
                    {accionPendiente?.tipo === 'rechazar'
                      ? 'La solicitud se cerrará y sus asientos quedarán disponibles.'
                      : 'Se liberarán los asientos reservados y se notificará al pasajero.'}
                  </Text>

                  <Text style={styles.label}>MOTIVO (OPCIONAL)</Text>

                  <TextInput
                    value={motivo}
                    onChangeText={setMotivo}
                    placeholder="Podés agregar un motivo"
                    placeholderTextColor={C.secundario}
                    style={[styles.input, styles.inputMotivo]}
                    multiline
                    maxLength={240}
                  />

                  <AccionBoton
                    texto="Confirmar"
                    variante="peligro"
                    onPress={() => { void confirmarAccion(); }}
                  />

                  <AccionBoton
                    texto="Volver"
                    variante="secundario"
                    onPress={() => setAccionPendiente(null)}
                  />
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <View style={styles.panel}>
    {mensaje ? (
        <Text style={styles.mensajeEstado}>{mensaje}</Text>
    ) : null}

    {gestion.errorAccion ? (
        <Text style={styles.error}>{gestion.errorAccion}</Text>
    ) : null}

    {seccion === 'solicitudes' ? (
      <>
        {!hayPendientesVisibles ? (
          <Text style={styles.mensajeSinPendientes}>No tenés solicitudes pendientes</Text>
        ) : null}

        {gruposVisibles.map((grupo, indiceGrupo) => {
          const viaje = grupo.viaje!;
          const fechaSalida = viaje.fecha_salida_local || viaje.fecha_salida;
          const claveDia = claveDiaViaje(fechaSalida);
          const cantidadDelDia = cantidadesPorDia.get(claveDia) ?? 1;
          const fechaAnterior = indiceGrupo > 0
            ? claveDiaViaje(gruposVisibles[indiceGrupo - 1].viaje?.fecha_salida_local || gruposVisibles[indiceGrupo - 1].viaje?.fecha_salida)
            : null;
          const mostrarEncabezadoDia = cantidadDelDia > 1 && fechaAnterior !== claveDia;
          const rutaBusqueda = `${viaje.origen} ${viaje.destino} ${grupo.solicitudes[0]?.viajeResumen ?? ''}`;
          const coincideRuta = !consultaNormalizada || normalizarBusqueda(rutaBusqueda).includes(consultaNormalizada);
          const solicitudesDelViaje = grupo.solicitudes.filter(solicitud =>
            solicitud.estado === 'pendiente' && (
              coincideRuta || !consultaNormalizada ||
              [solicitud.pasajero_nombre ?? '', ...obtenerPasajeros(solicitud).map(nombrePasajero)]
                .some(nombre => normalizarBusqueda(nombre).includes(consultaNormalizada))
            ),
          );
          const confirmadasDelViaje = grupo.solicitudes.filter(solicitud => solicitud.estado === 'aceptada');
          const pasajerosConfirmados = confirmadasDelViaje.flatMap(solicitud =>
            obtenerPasajeros(solicitud).map((pasajero, indicePasajero) => ({
              clave: `${solicitud.id}-${indicePasajero}`,
              nombre: nombrePasajero(pasajero),
              foto: pasajero.usuario_id === solicitud.pasajero_id
                ? solicitud.pasajero_foto || undefined
                : undefined,
            })),
          ).filter(pasajero =>
            coincideRuta || !consultaNormalizada || normalizarBusqueda(pasajero.nombre).includes(consultaNormalizada),
          );

          return (
            <React.Fragment key={grupo.id}>
              {mostrarEncabezadoDia ? (
                <Text style={styles.encabezadoDia}>{etiquetaDiaViaje(fechaSalida)}</Text>
              ) : null}
              <TarjetaSolicitudesViaje
                viaje={viaje}
                solicitudes={solicitudesDelViaje}
                pasajerosConfirmados={pasajerosConfirmados}
                expandida={viajesExpandidos.has(grupo.id)}
                procesandoIds={gestion.procesandoIds}
                mostrarSoloHora={cantidadDelDia > 1}
                onAlternarExpandida={() => alternarViaje(grupo.id)}
                onAbrirConfirmados={() => abrirVistaConfirmados(grupo.id)}
                onAbrirSolicitud={solicitud => abrirDetalle(solicitud as SolicitudConResumen, 'solicitudes')}
                onAceptar={solicitud => { void aceptarDesdeLista(solicitud as SolicitudConResumen); }}
                onRechazar={solicitud => abrirConfirmacion('rechazar', solicitud as SolicitudConResumen)}
              />
            </React.Fragment>
          );
        })}
      </>
    ) : (
        <>
          {confirmadasVisibles.length === 0 ? (
            <View style={styles.vacio}>
              <Icono nombre="check-circle" tamano={28} color={C.secundario} />
              <Text style={styles.vacioTitulo}>Todavía no hay reservas confirmadas</Text>
              <Text style={styles.textoSecundario}>
                Las solicitudes que aceptes van a aparecer acá.
              </Text>
            </View>
          ) : null}

          {agrupadas
            .filter(grupo => !viajeConfirmadosId || grupo.id === viajeConfirmadosId)
            .map(grupo => {
            const delViaje = grupo.solicitudes.filter(
              solicitud => solicitud.estado === 'aceptada',
            );

            if (!delViaje.length) return null;

            return (
              <View key={grupo.id} style={styles.grupoViaje}>
                <TarjetaRuta
                  ruta={delViaje[0].viajeResumen}
                  fecha={grupo.viaje?.fecha_salida}
                />

                {delViaje.map(solicitud => (
                  <View key={solicitud.id} style={styles.solicitudCard}>
                    <View style={styles.solicitudPrincipal}>
                      <Avatar
                        nombre={solicitud.pasajero_nombre || 'Pasajero'}
                        foto={solicitud.pasajero_foto || undefined}
                        tamano={44}
                        fondoRespaldo={C.avatarFondo}
                        colorInicial={C.avatarTexto}
                      />

                      <View style={styles.solicitudDatos}>
                        <Text style={styles.pasajeroNombre}>
                          {solicitud.pasajero_nombre || 'Pasajero'}
                        </Text>
                        <Text style={styles.textoSecundario}>
                          {solicitud.cantidad_asientos}{' '}
                          {solicitud.cantidad_asientos === 1 ? 'asiento' : 'asientos'}
                        </Text>
                      </View>

                      <EstadoPill estado="aceptada" />
                    </View>

                    {(solicitud.encuentros ?? []).map(encuentro => {
                      const pasajero = obtenerPasajeros(solicitud)[encuentro.pasajero_indice];

                      return (
                        <View key={encuentro.pasajero_indice} style={styles.encuentroResumen}>
                          <Text style={styles.encuentroNombre}>
                            {pasajero ? nombrePasajero(pasajero) : 'Pasajero'}
                          </Text>
                          <View style={styles.encuentroDatos}>
                            <Icono nombre="map-pin" tamano={14} color={C.secundario} />
                            <Text style={styles.encuentroTexto}>
                              {encuentro.punto_encuentro}
                            </Text>
                          </View>
                          <View style={styles.encuentroDatos}>
                            <Icono nombre="clock" tamano={14} color={C.secundario} />
                            <Text style={styles.encuentroTexto}>
                              {encuentro.hora_encuentro}
                            </Text>
                          </View>
                        </View>
                      );
                    })}

                    <View style={styles.accionesFila}>
                      <AccionBoton
                        texto="Puntos de encuentro"
                        variante="secundario"
                        onPress={() => abrirEdicionConfirmada(solicitud)}
                      />
                      {onAbrirChatDeViaje ? (
                        <AccionBoton
                          texto="Chat"
                          variante="primario"
                          onPress={() => onAbrirChatDeViaje(
                            solicitud.viaje_id,
                            solicitud.pasajero_nombre || undefined,
                          )}
                        />
                      ) : null}
                    </View>

                    <Pressable
                      onPress={() => abrirConfirmacion('cancelar', solicitud)}
                      style={styles.cancelarLink}
                    >
                      <Text style={styles.cancelarTexto}>Cancelar reserva</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            );
          })}
        </>
      )}

      <Modal
        visible={accionPendiente !== null}
        transparent
        animationType="none"
        onRequestClose={() => setAccionPendiente(null)}
      >
        <View style={styles.modalFondo}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setAccionPendiente(null)}
            accessibilityRole="button"
            accessibilityLabel="Cerrar confirmación"
          />

          <KeyboardAvoidingView
            pointerEvents="box-none"
            style={styles.modalTeclado}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={0}
          >
            <View
              style={[
                styles.modal,
                { paddingBottom: Math.max(insets.bottom, 20) },
              ]}
            >
              <ScrollView
                style={styles.modalScroll}
                contentContainerStyle={styles.modalScrollContenido}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.modalTitulo}>
                  {accionPendiente?.tipo === 'rechazar'
                    ? '¿Rechazar esta solicitud?'
                    : '¿Cancelar esta reserva?'}
                </Text>

                <Text style={styles.textoSecundario}>
                  {accionPendiente?.tipo === 'rechazar'
                    ? 'La solicitud se cerrará y sus asientos quedarán disponibles.'
                    : 'Se liberarán los asientos y el pasajero será notificado.'}
                </Text>

                <Text style={styles.label}>MOTIVO (OPCIONAL)</Text>

                <TextInput
                  value={motivo}
                  onChangeText={setMotivo}
                  placeholder="Podés agregar un motivo"
                  placeholderTextColor={C.secundario}
                  style={[styles.input, styles.inputMotivo]}
                  multiline
                  maxLength={240}
                />

                <AccionBoton
                  texto="Confirmar"
                  variante="peligro"
                  onPress={() => { void confirmarAccion(); }}
                />

                <AccionBoton
                  texto="Volver"
                  variante="secundario"
                  onPress={() => setAccionPendiente(null)}
                />
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

function TarjetaRuta({ ruta, fecha }: { ruta: string; fecha?: string }) {
  const { C, styles } = useColoresYEstilosPanelSolicitudes();
  return (
    <View style={styles.rutaCard}>
      <View style={styles.rutaIcono}>
        <Icono nombre="map-pin" tamano={17} color={C.azul} />
      </View>
      <View style={styles.rutaDatos}>
        <Text style={styles.rutaTexto}>{ruta}</Text>
        <Text style={styles.textoSecundario}>{fechaVisible(fecha)}</Text>
      </View>
    </View>
  );
}

function EstadoPill({ estado }: { estado: string }) {
  const { C, styles } = useColoresYEstilosPanelSolicitudes();
  const pendiente = estado === 'pendiente';

  return (
    <View style={[
      styles.estadoPill,
      pendiente ? styles.estadoPendiente : styles.estadoConfirmado,
    ]}>
      <Text style={[
        styles.estadoTexto,
        { color: pendiente ? C.pendiente : C.exito },
      ]}>
        {pendiente ? 'Pendiente' : 'Confirmada'}
      </Text>
    </View>
  );
}

function AccionBoton({
  texto,
  variante,
  onPress,
  disabled = false,
  cargando = false,
}: {
  texto: string;
  variante: 'primario' | 'secundario' | 'peligro';
  onPress: () => void;
  disabled?: boolean;
  cargando?: boolean;
}) {
  const { C, styles } = useColoresYEstilosPanelSolicitudes();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || cargando}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.boton,
        variante === 'primario' && styles.botonPrimario,
        variante === 'secundario' && styles.botonSecundario,
        variante === 'peligro' && styles.botonPeligro,
        (pressed || disabled) && styles.botonPresionado,
      ]}
    >
      {cargando ? (
        <ActivityIndicator size="small" color={variante === 'primario' ? C.aceptarTexto : C.principal} />
      ) : (
        <Text style={[
          styles.botonTexto,
          variante === 'primario' && styles.botonTextoPrimario,
          variante === 'peligro' && styles.botonTextoPeligro,
        ]}>
          {texto}
        </Text>
      )}
    </Pressable>
  );
}

function crearEstilosPanelSolicitudes(C: ColoresPanelSolicitudes) {
  return StyleSheet.create({
  mensajeSinPendientes: {
    color: C.secundario,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    paddingVertical: 8,
  },
  panel: {
    width: '100%',
    alignSelf: 'stretch',
    backgroundColor: C.fondo,
    borderRadius: radiosReservas.lg,
    paddingHorizontal: 0,
    paddingVertical: 0,
    gap: 14,
  },
  encabezadoDia: {
    color: C.secundario,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
    paddingTop: 2,
    paddingBottom: 0,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: C.neutroSuave,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    minHeight: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 8,
  },
  tabActivo: {
    backgroundColor: C.superficie,
  },
  tabTexto: {
    color: C.secundario,
    fontSize: 14,
    fontWeight: '600',
  },
  tabTextoActivo: {
    color: C.principal,
  },
  tabNumero: {
    color: C.secundario,
    fontWeight: '700',
    fontSize: 12,
  },
  tabNumeroActivo: {
    color: C.azul,
  },
  grupoViaje: {
    gap: 10,
  },
  rutaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: C.azulSuave,
    borderRadius: 14,
    padding: 13,
  },
  rutaIcono: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: C.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rutaDatos: {
    flex: 1,
    gap: 3,
  },
  rutaTexto: {
    color: C.principal,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  solicitudCard: {
    backgroundColor: C.superficie,
    borderRadius: 18,
    padding: 14,
    gap: 13,
    shadowColor: C.sombra,
    shadowOpacity: C.opacidadSombra,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  solicitudPrincipal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  solicitudDatos: {
    flex: 1,
    gap: 4,
  },
  pasajeroNombre: {
    color: C.principal,
    fontSize: 15,
    fontWeight: '700',
  },
  textoSecundario: {
    color: C.secundario,
    fontSize: 12,
    lineHeight: 18,
  },
  estadoPill: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  estadoPendiente: {
    backgroundColor: C.pendienteSuave,
  },
  estadoConfirmado: {
    backgroundColor: C.exitoSuave,
  },
  estadoTexto: {
    fontSize: 11,
    fontWeight: '700',
  },
  accionesFila: {
    flexDirection: 'row',
    gap: 9,
  },
  boton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  botonPrimario: {
    backgroundColor: C.acento,
  },
  botonSecundario: {
    backgroundColor: C.neutroSuave,
  },
  botonPeligro: {
    backgroundColor: C.rejectBackground,
  },
  botonPresionado: {
    opacity: 0.72,
  },
  botonTexto: {
    color: C.principal,
    fontWeight: '700',
    fontSize: 13,
    textAlign: 'center',
  },
  botonTextoPrimario: {
    color: C.aceptarTexto,
  },
  botonTextoPeligro: {
    color: C.peligro,
  },
  verDetalle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.borde,
  },
  verDetalleTexto: {
    color: C.azul,
    fontWeight: '700',
    fontSize: 13,
  },
  vacio: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 30,
    gap: 9,
    backgroundColor: C.superficie,
    borderRadius: 18,
  },
  vacioTitulo: {
    color: C.principal,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  sinPendientes: {
    color: C.secundario,
    backgroundColor: C.superficie,
    borderRadius: 12,
    padding: 13,
    fontSize: 13,
  },
  mensajeEstado: {
    color: C.exito,
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 5,
  },
  error: {
    color: C.peligro,
    fontSize: 13,
    paddingVertical: 5,
  },
  volver: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  volverTexto: {
    color: C.principal,
    fontWeight: '700',
    fontSize: 14,
  },
  detalleCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  detalleCabeceraDatos: {
    flex: 1,
    gap: 5,
  },
  nombreGrande: {
    color: C.principal,
    fontSize: 19,
    fontWeight: '700',
  },
  seccionTitulo: {
    color: C.principal,
    fontSize: 17,
    fontWeight: '700',
  },
  pasajeroCard: {
    backgroundColor: C.superficie,
    borderRadius: 16,
    padding: 14,
    gap: 9,
  },
  pasajeroTituloFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  pasajeroNumero: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: C.azulSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pasajeroNumeroTexto: {
    color: C.azul,
    fontWeight: '800',
  },
  pasajeroDatos: {
    flex: 1,
    gap: 3,
  },
  pasajeroTipo: {
    color: C.secundario,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  label: {
    color: C.secundario,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 3,
  },
  input: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: C.celda,
    paddingHorizontal: 12,
    color: C.principal,
    fontSize: 14,
    borderWidth: 1,
    borderColor: C.borde,
  },
  inputHora: {
    width: 112,
  },
  inputMotivo: {
    minHeight: 82,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  accionesDetalle: {
    flexDirection: 'row',
    gap: 10,
  },
  accionesSecundarias: {
    gap: 9,
  },
  encuentroResumen: {
    backgroundColor: C.celda,
    borderRadius: 12,
    padding: 11,
    gap: 6,
  },
  encuentroNombre: {
    color: C.principal,
    fontWeight: '700',
    fontSize: 13,
  },
  encuentroDatos: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  encuentroTexto: {
    color: C.secundario,
    fontSize: 12,
    flex: 1,
  },
  puntoEncuentroResumen: {
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 8,
    backgroundColor: C.superficie,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.borde,
  },
  puntoEncuentroFila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  puntoEncuentroLugar: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  puntoEncuentroLugarTexto: {
    flex: 1,
    minWidth: 0,
    color: C.principal,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  puntoEncuentroCambiar: {
    minWidth: 82,
    minHeight: 38,
    paddingHorizontal: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.azul,
    borderRadius: 11,
    backgroundColor: C.superficie,
  },
  puntoEncuentroCambiarTexto: {
    color: C.azul,
    fontSize: 13,
    fontWeight: '800',
  },
  puntoEncuentroHora: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 0,
  },
  puntoEncuentroHoraEtiqueta: {
    color: C.secundario,
    fontSize: 12,
    flexShrink: 1,
  },
  puntoEncuentroHoraValor: {
    color: C.principal,
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  puntoEncuentroEdicion: {
    gap: 9,
  },
  puntoEncuentroListo: {
    alignSelf: 'flex-end',
    minWidth: 82,
    minHeight: 40,
  },
  cancelarLink: {
    alignSelf: 'flex-end',
    padding: 8,
  },
  cancelarTexto: {
    color: C.peligro,
    fontSize: 12,
    fontWeight: '700',
  },
  modalFondo: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: C.overlay,
  },
  modalTeclado: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modal: {
    width: '100%',
    backgroundColor: C.superficie,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 20,
    paddingHorizontal: 20,
    maxHeight: '90%',
    flexShrink: 1,
  },
  modalScroll: {
    flexShrink: 1,
    backgroundColor: C.superficie,
  },
  modalScrollContenido: {
    gap: 13,
    paddingBottom: 8,
  },
  modalTitulo: {
    color: C.principal,
    fontSize: 19,
    fontWeight: '800',
  },
  });
}
