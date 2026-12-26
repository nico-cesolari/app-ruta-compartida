// Archivo: mobile/src/modules/mochileros/presentation/MochilerosScreen.tsx
/** Preferencias de visibilidad del perfil Mochilero/a. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  ActivityIndicator,
  Text,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BotonVolver } from '../../../presentation/components/BotonVolver';
import { colors, shadow } from '../../../core/theme/theme';
import type {
  EstadoMochileros,
  MochilerosRepository,
  PerfilMochilero,
} from '../domain/Mochileros';
import { useDialogosAplicacion } from '../../../presentation/hooks/useDialogosAplicacion';
import { useSeguimientoVisitaMochileros } from './useSeguimientoVisitaMochileros';

interface Props {
  servicios: MochilerosRepository;
  onVolver: () => void;
  /** Se conserva por compatibilidad con la navegación existente. */
  onAbrirAmigos: () => void;
}

/** Tonos locales de esta pantalla: la paleta global del tema no se modifica. */
const PALETA = {
  fondo: colors.background,
  tarjeta: colors.surface,
  marron: colors.primaryAction,
  texto: colors.text,
  secundario: colors.textMuted,
  verde: colors.success,
  fondoVerde: colors.successBg,
  switchApagado: colors.handle,
  divisor: colors.border,
  blanco: '#FFFFFF',
};

function describirError(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return 'No pudimos guardar los cambios. Revisá tu conexión e intentá de nuevo.';
}

export function MochilerosScreen({
  servicios,
  onVolver,
  onAbrirAmigos: _onAbrirAmigos,
}: Props) {
  // La navegación todavía entrega este callback; la nueva pantalla lo reemplaza
  // por el interruptor de visibilidad cuando exista soporte persistente.
  void _onAbrirAmigos;

  const insets = useSafeAreaInsets();
  const { alertar, preguntar, renderDialogo, renderToast } = useDialogosAplicacion();
  const [estado, setEstado] = useState<EstadoMochileros | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activo, setActivo] = useState(false);
  const [mostrarInsignia, setMostrarInsignia] = useState(false);
  const [mostrarDestinosVisitados, setMostrarDestinosVisitados] = useState(false);
  const montadoRef = useRef(true);

  const cargarEstado = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const respuesta = await servicios.obtenerEstado();
      if (!montadoRef.current) return;
      setEstado(respuesta);
      setActivo(Boolean(respuesta.perfil.activo));
      setMostrarInsignia(Boolean(respuesta.perfil.mostrar_insignia));
      setMostrarDestinosVisitados(Boolean(respuesta.perfil.mostrar_destinos_visitados));
    } catch (errorCarga) {
      if (montadoRef.current) setError(describirError(errorCarga));
    } finally {
      if (montadoRef.current) setCargando(false);
    }
  }, [servicios]);

  const {
    seguimiento,
    iniciando: iniciandoSeguimiento,
    error: errorSeguimiento,
    iniciarSeguimiento,
    cancelarSeguimiento,
  } = useSeguimientoVisitaMochileros({
    servicios, preguntar, alertar, alConfirmarVisita: cargarEstado,
  });

  useEffect(() => {
    montadoRef.current = true;
    void cargarEstado();
    return () => {
      montadoRef.current = false;
    };
  }, [cargarEstado]);

  const perfilGuardado = estado?.perfil;
  const hayCambiosSinGuardar = Boolean(perfilGuardado && (
    activo !== Boolean(perfilGuardado.activo)
    || mostrarInsignia !== Boolean(perfilGuardado.mostrar_insignia)
    || mostrarDestinosVisitados !== Boolean(perfilGuardado.mostrar_destinos_visitados)
  ));

  const guardarCambios = useCallback(async () => {
    if (!estado) return;

    setGuardando(true);
    setError(null);
    try {
      // Los campos históricos se envían con sus valores actuales. Se ocultan
      // en esta pantalla, pero no se borran ni se reemplazan por valores nuevos.
      const perfil: PerfilMochilero = {
        estilo: estado.perfil.estilo,
        descripcion: estado.perfil.descripcion,
        visibilidad: estado.perfil.visibilidad,
        activo,
        mostrar_insignia: mostrarInsignia,
        mostrar_destinos_visitados: mostrarDestinosVisitados,
      };
      await servicios.actualizarPerfil(perfil);
      await cargarEstado();
    } catch (errorGuardado) {
      if (montadoRef.current) setError(describirError(errorGuardado));
    } finally {
      if (montadoRef.current) setGuardando(false);
    }
  }, [activo, cargarEstado, estado, mostrarDestinosVisitados, mostrarInsignia, servicios]);

  const switchDependienteDeshabilitado = !activo || cargando || guardando;
  const modoMochileroActivo = Boolean(perfilGuardado?.activo) && activo;

  useEffect(() => {
    if (!modoMochileroActivo && seguimiento) void cancelarSeguimiento();
  }, [modoMochileroActivo, seguimiento, cancelarSeguimiento]);

  return (
    <View style={[styles.pantalla, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.contenido}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cabecera}>
          <BotonVolver
            onPress={onVolver}
            accessibilityLabel="Volver"
            tamanoIcono={22}
            colorIcono={PALETA.marron}
            style={styles.botonVolver}
          />
          <View style={styles.cabeceraTextos}>
            <Text accessibilityRole="header" style={styles.titulo}>Modo mochilero</Text>
            <Text style={styles.subtitulo}>Opcional. Podés cambiarlo cuando quieras.</Text>
          </View>
        </View>

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        <View style={[styles.tarjeta, styles.tarjetaPrincipal]}>
          <View style={styles.filaPrincipal}>
            <View style={styles.iconoMochila}>
              <Svg width={30} height={30} viewBox="0 0 24 24" fill="none">
                {/* Asa superior */}
                <Path
                  d="M9 7.5V5.7a3 3 0 0 1 6 0v1.8"
                  stroke={colors.success}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Cuerpo de la mochila */}
                <Path
                  d="M8.5 7.5h7A3.5 3.5 0 0 1 19 11v6a4.5 4.5 0 0 1-4.5 4.5h-5A4.5 4.5 0 0 1 5 17v-6a3.5 3.5 0 0 1 3.5-3.5Z"
                  stroke={colors.success}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Bolsillo frontal */}
                <Path
                  d="M9 14h6"
                  stroke={colors.success}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
              </Svg>
            </View>
            <View style={styles.textosFila}>
              <Text style={styles.tituloFilaPrincipal}>Mochilero/a</Text>
              <Text style={styles.descripcionFila}>Viajás liviano y te gusta conocer gente en el camino.</Text>
            </View>
            <Switch
              accessibilityLabel="Activar Mochilero/a"
              accessibilityState={{ disabled: cargando || guardando }}
              value={activo}
              onValueChange={setActivo}
              disabled={cargando || guardando}
              trackColor={{ false: PALETA.switchApagado, true: PALETA.marron }}
              thumbColor={PALETA.blanco}
              ios_backgroundColor={PALETA.switchApagado}
              style={styles.switch}
            />
          </View>
        </View>

        <View style={styles.tarjeta}>
          <Text style={styles.tituloGrupo}>QUÉ MOSTRAR EN TU PERFIL</Text>

          <View style={[styles.filaPreferencia, switchDependienteDeshabilitado && styles.filaDeshabilitada]}>
            <View style={styles.textosFila}>
              <Text style={styles.tituloFila}>Insignia Mochilero/a</Text>
              <Text style={styles.descripcionFila}>Se ve junto a tu nombre.</Text>
            </View>
            <Switch
              accessibilityLabel="Mostrar insignia Mochilero/a"
              accessibilityState={{ disabled: switchDependienteDeshabilitado }}
              value={mostrarInsignia}
              onValueChange={setMostrarInsignia}
              disabled={switchDependienteDeshabilitado}
              trackColor={{ false: PALETA.switchApagado, true: PALETA.marron }}
              thumbColor={PALETA.blanco}
              ios_backgroundColor={PALETA.switchApagado}
              style={styles.switch}
            />
          </View>

          <View style={styles.divisor} />

          <View style={[
            styles.filaPreferencia,
            { opacity: switchDependienteDeshabilitado ? 0.42 : 0.68 },
          ]}>
            <View style={styles.textosFila}>
              <Text style={styles.tituloFila}>Mis próximos destinos (próximamente)</Text>
              <Text style={styles.descripcionFila}>Para que te encuentren quienes van al mismo lugar.</Text>
            </View>
            <Switch
              accessibilityLabel="Mis próximos destinos, función todavía no disponible"
              accessibilityState={{ disabled: true }}
              value={false}
              disabled
              trackColor={{ false: PALETA.switchApagado, true: PALETA.marron }}
              thumbColor={PALETA.blanco}
              ios_backgroundColor={PALETA.switchApagado}
              style={styles.switch}
            />
          </View>

          <View style={styles.divisor} />

          <View style={[styles.filaPreferencia, switchDependienteDeshabilitado && styles.filaDeshabilitada]}>
            <View style={styles.textosFila}>
              <Text style={styles.tituloFila}>Destinos que visité</Text>
              <Text style={styles.descripcionFila}>Aparecen en tu perfil de viajero.</Text>
            </View>
            <Switch
              accessibilityLabel="Mostrar destinos que visité"
              accessibilityState={{ disabled: switchDependienteDeshabilitado }}
              value={mostrarDestinosVisitados}
              onValueChange={setMostrarDestinosVisitados}
              disabled={switchDependienteDeshabilitado}
              trackColor={{ false: PALETA.switchApagado, true: PALETA.marron }}
              thumbColor={PALETA.blanco}
              ios_backgroundColor={PALETA.switchApagado}
              style={styles.switch}
            />
          </View>
        </View>

        <View style={styles.tarjeta}>
          <Text style={styles.tituloGrupo}>DESTINOS Y MEDALLAS</Text>
          <Text style={styles.resumenDestinos}>
            {estado ? `${estado.destinos_visitados} de ${estado.total_destinos} destinos acreditados` : 'Cargando tu progreso…'}
          </Text>
          <Text style={styles.ayudaDestinos}>
            Al llegar a un destino, podés acreditar la visita con ubicación precisa y cinco minutos de permanencia.
          </Text>

          {cargando ? (
            <ActivityIndicator color={PALETA.marron} style={styles.cargaDestinos} />
          ) : estado?.destinos.map(destino => {
            const activoEnEsteDestino = seguimiento?.destinoId === destino.id;
            const medalla = estado.medallas.find(item => item.destino_id === destino.id);
            const segundosRestantes = seguimiento?.respuesta.segundos_restantes ?? 300;
            const minutos = Math.floor(Math.max(0, segundosRestantes) / 60);
            const segundos = Math.max(0, segundosRestantes) % 60;
            const tiempo = `${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`;

            return (
              <View key={destino.id} style={styles.filaDestino}>
                <View style={styles.textosFila}>
                  <Text style={styles.tituloFila}>{destino.nombre}</Text>
                  <Text style={styles.descripcionFila}>{destino.localidad}, {destino.provincia}</Text>
                  {medalla ? <Text style={styles.medallaDestino}>{medalla.desbloqueada ? `Medalla: ${medalla.nombre}` : 'Medalla pendiente'}</Text> : null}
                </View>

                {destino.visitado ? (
                  <Text style={styles.destinoVisitado}>Visitado</Text>
                ) : activoEnEsteDestino ? (
                  <View style={styles.accionesDestino}>
                    <Text style={styles.destinoEnCurso}>En curso · {tiempo}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Cancelar acreditación de ${destino.nombre}`}
                      onPress={() => void cancelarSeguimiento()}
                      style={styles.botonDestinoSecundario}
                    >
                      <Text style={styles.textoBotonDestinoSecundario}>Cancelar</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Acreditar visita a ${destino.nombre}`}
                    accessibilityState={{ disabled: !modoMochileroActivo || iniciandoSeguimiento || Boolean(seguimiento) }}
                    disabled={!modoMochileroActivo || iniciandoSeguimiento || Boolean(seguimiento)}
                    onPress={() => void iniciarSeguimiento(destino.id)}
                    style={({ pressed }) => [
                      styles.botonDestino,
                      (!modoMochileroActivo || iniciandoSeguimiento || Boolean(seguimiento)) && styles.botonDestinoDeshabilitado,
                      pressed && styles.botonDestinoPresionado,
                    ]}
                  >
                    <Text style={styles.textoBotonDestino}>
                      {iniciandoSeguimiento ? 'Iniciando…' : 'Acreditar'}
                    </Text>
                  </Pressable>
                )}
              </View>
            );
          })}

          {!modoMochileroActivo ? (
            <Text style={styles.ayudaDestinos}>Activá y guardá el modo Mochilero/a para comenzar a acreditar destinos.</Text>
          ) : null}
          {errorSeguimiento ? <Text accessibilityRole="alert" style={styles.error}>{errorSeguimiento}</Text> : null}
        </View>

        <View style={[
          styles.tarjeta,
          styles.tarjetaCompaneros,
          !activo || cargando || guardando ? styles.filaDeshabilitada : styles.tarjetaNoDisponible,
        ]}>
          <View style={styles.filaPreferencia}>
            <View style={styles.textosFila}>
              <Text style={styles.tituloFila}>Aparecer en Compañeros de ruta (próximamente)</Text>
              <Text style={styles.descripcionFila}>Otros viajeros pueden verte y conectar con vos.</Text>
            </View>
            <Switch
              accessibilityLabel="Aparecer en Compañeros de ruta, función todavía no disponible"
              accessibilityState={{ disabled: true }}
              value={false}
              disabled
              trackColor={{ false: PALETA.switchApagado, true: PALETA.marron }}
              thumbColor={PALETA.blanco}
              ios_backgroundColor={PALETA.switchApagado}
              style={styles.switch}
            />
          </View>
        </View>

        <View style={styles.avisoPrivacidad}>
          <MaterialCommunityIcons
            name="shield-check-outline"
            size={21}
            color={PALETA.verde}
            style={styles.iconoAviso}
          />
          <Text style={styles.textoAviso}>
            Tu ubicación precisa se usa solo para verificar una visita mientras la app está abierta. No se publica ni se comparte en tiempo real.
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.pieFijo, { paddingBottom: Math.max(insets.bottom, 18) }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Guardar cambios"
          accessibilityState={{
            disabled: !hayCambiosSinGuardar || guardando || cargando,
            busy: guardando,
          }}
          disabled={!hayCambiosSinGuardar || guardando || cargando}
          onPress={() => void guardarCambios()}
          style={({ pressed }) => [
            styles.botonGuardar,
            (!hayCambiosSinGuardar || guardando || cargando) && styles.botonGuardarDeshabilitado,
            pressed && hayCambiosSinGuardar && !guardando && !cargando && styles.botonGuardarPresionado,
          ]}
        >
          <Text style={styles.textoBotonGuardar}>{guardando ? 'Guardando…' : 'Guardar cambios'}</Text>
        </Pressable>
      </View>
      {renderDialogo}
      {renderToast}
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: PALETA.fondo,
  },
  scroll: {
    flex: 1,
  },
  contenido: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 18,
    gap: 14,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 6,
  },
  botonVolver: {
    width: 44,
    height: 44,
    borderRadius: 14,
    marginTop: 0,
    marginLeft: 0,
    marginRight: 0,
    backgroundColor: PALETA.tarjeta,
    shadowColor: PALETA.texto,
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cabeceraTextos: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titulo: {
    color: PALETA.texto,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: '800',
    letterSpacing: -0.45,
  },
  subtitulo: {
    color: PALETA.secundario,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  },
  tarjeta: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 16,
    ...shadow.card,
    shadowColor: PALETA.texto,
    shadowOpacity: 0.045,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  tarjetaPrincipal: {
    paddingVertical: 16,
  },
  filaPrincipal: {
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconoMochila: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETA.fondoVerde,
  },
  textosFila: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  tituloFilaPrincipal: {
    color: PALETA.texto,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '800',
  },
  tituloGrupo: {
    color: PALETA.secundario,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 3,
  },
  filaPreferencia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  tituloFila: {
    color: PALETA.texto,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '800',
  },
  descripcionFila: {
    color: PALETA.secundario,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '400',
  },
  switch: {
    flexShrink: 0,
    transform: [{ scaleX: 1.04 }, { scaleY: 1 }],
  },
  divisor: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: PALETA.divisor,
  },
  filaDeshabilitada: {
    opacity: 0.42,
  },
  tarjetaNoDisponible: {
    opacity: 0.68,
  },
  tarjetaCompaneros: {
    paddingVertical: 16,
  },
  avisoPrivacidad: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: PALETA.fondoVerde,
    marginTop: 0,
  },
  iconoAviso: {
    marginTop: 1,
  },
  textoAviso: {
    flex: 1,
    color: PALETA.verde,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '800',
  },
  pieFijo: {
    paddingHorizontal: 20,
    paddingTop: 10,
    backgroundColor: PALETA.fondo,
  },
  botonGuardar: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETA.marron,
    paddingHorizontal: 16,
  },
  botonGuardarDeshabilitado: {
    opacity: 0.48,
  },
  botonGuardarPresionado: {
    opacity: 0.88,
  },
  textoBotonGuardar: {
    color: PALETA.blanco,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '800',
  },
  resumenDestinos: {
    color: PALETA.texto,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '800',
    marginTop: 4,
  },
  ayudaDestinos: {
    color: PALETA.secundario,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  cargaDestinos: {
    marginVertical: 20,
  },
  filaDestino: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: PALETA.divisor,
  },
  medallaDestino: {
    color: PALETA.secundario,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  destinoVisitado: {
    color: PALETA.verde,
    fontSize: 12,
    fontWeight: '800',
  },
  destinoEnCurso: {
    color: PALETA.marron,
    fontSize: 12,
    fontWeight: '800',
  },
  accionesDestino: {
    alignItems: 'flex-end',
    gap: 7,
  },
  botonDestino: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETA.marron,
  },
  botonDestinoDeshabilitado: {
    opacity: 0.4,
  },
  botonDestinoPresionado: {
    opacity: 0.82,
  },
  textoBotonDestino: {
    color: PALETA.blanco,
    fontSize: 12,
    fontWeight: '800',
  },
  botonDestinoSecundario: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  textoBotonDestinoSecundario: {
    color: PALETA.secundario,
    fontSize: 12,
    fontWeight: '700',
  },
  error: {
    color: '#A63226',
    fontSize: 13,
    lineHeight: 19,
  },
  switchPrincipal: {
    transform: [
      { translateY: 15 },
      { scaleX: 1.04 },
      { scaleY: 1 },
    ],
  },
});
