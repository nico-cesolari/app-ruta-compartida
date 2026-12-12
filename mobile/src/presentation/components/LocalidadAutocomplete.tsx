// Archivo: mobile/src/presentation/components/LocalidadAutocomplete.tsx
/** Permite buscar y seleccionar localidades mediante sugerencias. */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, dimensions, fontSize, radius, spacing } from '../../core/theme/design-system';
import { Icono, type NombreIcono } from './Icono';
import { normalizarLocalidad, sameRoute } from '../../core/utils/localidad';
import { distanciaKm } from '../../core/utils/geografia';
import type { LocalidadArgentina as LocalidadArgentinaModelo } from '../../domain/entities/LocalidadArgentina';
import { FilaLocalidad } from './FilaLocalidad';
import { useIdioma } from '../context/IdiomaContext';
export type { LocalidadArgentina } from '../../domain/entities/LocalidadArgentina';


interface ResultadoGeoRef {
  id?: string;
  nombre?: string;
  provincia?: { nombre?: string };
  centroide?: { lat?: number; lon?: number };
}

interface Props {
  placeholder: string;
  icono?: NombreIcono;
  /** Desactiva los marcadores decorativos en campos de origen y destino. */
  mostrarIcono?: boolean;
  /** Muestra el icono decorativo al final del campo, sin alterar los resultados sugeridos. */
  iconoDerecha?: boolean;
  /** Contenido opcional entre el input y las sugerencias; útil para acciones del selector. */
  contenidoDespuesDelCampo?: React.ReactNode;
  onSeleccionar: (localidad: LocalidadArgentinaModelo | null, target: 'origen' | 'destino') => void;
  /** Campo que se está editando; evita que el selector escriba en el destino equivocado. */
  target?: 'origen' | 'destino';
  /** Localidades que no deben aparecer como opciones válidas (por ejemplo, el origen al elegir destino). */
  localidadesExcluir?: string[];
  /** Localidad seleccionada desde la pantalla que contiene el campo; permite intercambiar origen y destino. */
  value?: LocalidadArgentinaModelo | null;
  /** Reserva espacio a la derecha cuando hay un control flotante sobre el campo. */
  reservarEspacioDerecho?: boolean;
  /** Ciudades recientes o frecuentes que se muestran al enfocar un campo vacío. */
  sugerenciasIniciales?: LocalidadArgentinaModelo[];
  /** Enfoca el campo al abrir y al elegir origen puede avanzar automáticamente a destino. */
  enfocarAlAbrir?: boolean;
  onSiguiente?: () => void;
  resetKey?: number;
  /** Coordenadas opcionales para priorizar resultados cercanos a la persona. */
  ubicacionReferencia?: { latitud: number; longitud: number } | null;
  /** Estado visual y mensaje para una localidad rechazada por duplicar el otro extremo. */
  rechazada?: boolean;
  mensajeError?: string | null;
}

function normalizarBusqueda(valor: string): string {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR').trim();
}

export function SelectorLocalidad({ placeholder, icono = 'map-pin', mostrarIcono = true, iconoDerecha = false, contenidoDespuesDelCampo, onSeleccionar, target = 'origen', localidadesExcluir = [], value: valorExterno, reservarEspacioDerecho = false, sugerenciasIniciales = [], enfocarAlAbrir = false, onSiguiente, resetKey = 0, ubicacionReferencia, rechazada = false, mensajeError }: Props) {
  const { t } = useIdioma();
  const [consulta, setConsulta] = useState('');
  const [resultados, setResultados] = useState<LocalidadArgentinaModelo[]>([]);
  const [campoEnfocado, setCampoEnfocado] = useState(false);
  const [seleccionada, setSeleccionada] = useState<LocalidadArgentinaModelo | null>(null);
  const [localidadResaltada, setLocalidadResaltada] = useState<LocalidadArgentinaModelo | null>(null);
  const temporizadorResaltado = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(false);
  const [intentoBusqueda, setIntentoBusqueda] = useState(0);
  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const focoInicialObtenido = useRef(false);

  useEffect(() => {
    // Reinicia los campos locales cuando el padre comienza una selección nueva.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConsulta('');
    setSeleccionada(null);
    setResultados([]);
    setLocalidadResaltada(null);
    setCargando(false);
    setError(false);
  }, [resetKey]);

  useEffect(() => () => {
    if (temporizadorResaltado.current) clearTimeout(temporizadorResaltado.current);
  }, []);

  useEffect(() => {
    if (!enfocarAlAbrir) {
      focoInicialObtenido.current = false;
      return;
    }

    // iOS puede terminar la animación del modal después del primer foco; reintentamos una vez
    // si el TextInput todavía no recibió onFocus, sin robar el foco durante la escritura.
    focoInicialObtenido.current = false;
    const enfocarSiHaceFalta = () => {
      if (!focoInicialObtenido.current) inputRef.current?.focus();
    };
    const primerIntento = setTimeout(enfocarSiHaceFalta, 360);
    const reintento = setTimeout(enfocarSiHaceFalta, 650);
    return () => {
      clearTimeout(primerIntento);
      clearTimeout(reintento);
    };
  }, [enfocarAlAbrir, target]);

  // Sincroniza cambios externos (por ejemplo, al intercambiar origen y destino)
  // sin borrar el texto que se está escribiendo mientras no hay una selección.
  useEffect(() => {
    if (valorExterno === undefined) return;
    if (valorExterno) {
      // Sincroniza la selección externa (incluido el intercambio de origen y destino).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSeleccionada(valorExterno);
      setConsulta(valorExterno.nombre);
      setResultados([]);
      setCargando(false);
      setError(false);
    } else {
      // Al editar, el campo padre se limpia, pero el texto que la persona está escribiendo se conserva.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSeleccionada(null);
      setResultados([]);
      setCargando(false);
      setError(false);
    }
  }, [valorExterno]);

  useEffect(() => {
    if (seleccionada || consulta.trim().length < 2) return;
    let vigente = true;
    const temporizador = setTimeout(async () => {
      setCargando(true);
      setError(false);
      try {
        const url = 'https://apis.datos.gob.ar/georef/api/localidades?nombre=' +
          encodeURIComponent(consulta.trim()) + '&max=20&campos=estandar';
        const respuesta = await fetch(url);
        if (!respuesta.ok) throw new Error('No se pudo consultar GeoRef');
        const datos = await respuesta.json() as { localidades?: ResultadoGeoRef[] };
        const localidades = (datos.localidades ?? [])
          .filter(x => x.nombre && x.provincia?.nombre)
          .map(x => ({
            id: x.id ?? (x.nombre + '-' + x.provincia?.nombre),
            nombre: x.nombre as string,
            provincia: x.provincia?.nombre as string,
            etiqueta: normalizarLocalidad(x.nombre) === normalizarLocalidad(x.provincia?.nombre)
              ? (x.nombre as string)
              : (x.nombre as string) + ', ' + (x.provincia?.nombre as string),
            latitud: x.centroide?.lat,
            longitud: x.centroide?.lon,
          }));
        const unicas = localidades
          .filter(localidad => !localidadesExcluir.some(etiqueta => sameRoute(etiqueta, localidad.etiqueta)))
          .filter((localidad, indice, lista) =>
            lista.findIndex(otra => normalizarLocalidad(otra.etiqueta) === normalizarLocalidad(localidad.etiqueta)) === indice,
          );
        // GeoRef no expone un indicador estable de popularidad en esta respuesta: conservamos su orden como desempate,
        // priorizamos coincidencias exactas y, si hay coordenadas, cercanía; solo desempata Villa María por Córdoba.
        const consultaNormalizada = normalizarBusqueda(consulta);
        const esBusquedaVillaMaria = consultaNormalizada === 'villa maria';
        const puntuacionNombre = (localidad: LocalidadArgentinaModelo) => {
          const nombre = normalizarBusqueda(localidad.nombre);
          if (nombre === consultaNormalizada) return 0;
          if (nombre.startsWith(consultaNormalizada)) return 1;
          if (nombre.includes(consultaNormalizada)) return 2;
          return 3;
        };
        const puntuacionVillaMaria = (localidad: LocalidadArgentinaModelo) =>
          esBusquedaVillaMaria && normalizarBusqueda(localidad.nombre) === 'villa maria'
            ? (normalizarBusqueda(localidad.provincia) === 'cordoba' ? 0 : 1)
            : 0;
        const distancia = (localidad: LocalidadArgentinaModelo) => ubicacionReferencia
          ? distanciaKm(ubicacionReferencia.latitud, ubicacionReferencia.longitud, localidad.latitud, localidad.longitud)
          : 0;
        const ordenadas = unicas
          .map((localidad, indice) => ({ localidad, indice }))
          .sort((a, b) =>
            puntuacionNombre(a.localidad) - puntuacionNombre(b.localidad)
            || puntuacionVillaMaria(a.localidad) - puntuacionVillaMaria(b.localidad)
            || distancia(a.localidad) - distancia(b.localidad)
            || a.indice - b.indice,
          )
          .map(item => item.localidad);
        if (vigente) setResultados(ordenadas);
      } catch {
        if (vigente) {
          setResultados([]);
          setError(true);
        }
      } finally {
        if (vigente) setCargando(false);
      }
    }, 350);
    return () => {
      vigente = false;
      clearTimeout(temporizador);
    };
  }, [consulta, seleccionada, ubicacionReferencia, localidadesExcluir, intentoBusqueda]);

  const cambiarConsulta = (texto: string) => {
    // La edición es provisional: la selección externa se conserva hasta elegir
    // otra localidad. Si la persona vuelve o cierra el selector, no pierde su ruta.
    setSeleccionada(null);
    setResultados([]);
    setCargando(false);
    setError(false);
    setConsulta(texto);
  };

  /** La X es una eliminación explícita y sincroniza también el estado del formulario padre. */
  const limpiarConsulta = () => {
    cambiarConsulta('');
    onSeleccionar(null, target);
  };

  const elegir = (localidad: LocalidadArgentinaModelo) => {
    if (localidadesExcluir.some(etiqueta => sameRoute(etiqueta, localidad.etiqueta))) return;
    setSeleccionada(localidad);
    setConsulta(localidad.nombre);
    setResultados([]);
    setCargando(false);
    setError(false);
    setLocalidadResaltada(localidad);
    if (temporizadorResaltado.current) clearTimeout(temporizadorResaltado.current);
    temporizadorResaltado.current = setTimeout(() => setLocalidadResaltada(null), 250);
    onSeleccionar(localidad, target);
  };

  return (
    <View style={styles.contenedor}>
      <View style={[
        styles.campo,
        reservarEspacioDerecho && styles.campoConEspacioDerecho,
        campoEnfocado && styles.campoEnfocado,
        rechazada && styles.campoRechazado,
      ]}>
        {mostrarIcono && !iconoDerecha ? (
          <View style={[styles.iconoBusqueda, rechazada && styles.iconoBusquedaRechazada]} pointerEvents="none">
            <Icono nombre={icono} tamano={17} color={rechazada ? colors.danger : colors.primary} />
          </View>
        ) : null}
        <TextInput
          ref={inputRef}
          value={consulta}
          onChangeText={cambiarConsulta}
          onFocus={() => { focoInicialObtenido.current = true; setCampoEnfocado(true); }}
          onBlur={() => setCampoEnfocado(false)}
          onSubmitEditing={onSiguiente}
          blurOnSubmit={!onSiguiente}
          accessibilityLabel={placeholder}
          accessibilityState={{ busy: cargando }}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="words"
          autoCorrect={false}
          keyboardType="default"
          showSoftInputOnFocus
          returnKeyType={onSiguiente ? 'next' : 'search'}
          style={[styles.input, rechazada && styles.inputRechazado]}
        />
        {consulta.trim().length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('locality.clearText')}
            hitSlop={4}
            onPress={limpiarConsulta}
            style={({ pressed }) => [styles.botonLimpiar, pressed && styles.botonLimpiarPresionado]}
          >
            <Icono nombre="x" tamano={16} color={colors.textMuted} />
          </Pressable>
        ) : null}
        {mostrarIcono && iconoDerecha ? (
          <View style={styles.iconoDerechaSlot} pointerEvents="none">
            <Icono nombre={icono} tamano={18} color={rechazada ? colors.danger : colors.primary} />
          </View>
        ) : null}
      </View>
      {rechazada && mensajeError ? (
        <View accessibilityRole="alert" style={styles.errorSeleccionLocalidad}>
          <Icono nombre="alert-circle" tamano={16} color={colors.danger} />
          <Text style={styles.errorSeleccionLocalidadTexto}>{mensajeError}</Text>
        </View>
      ) : null}
      {contenidoDespuesDelCampo ?? null}
      {!cargando && !error && campoEnfocado && !seleccionada && consulta.trim().length === 1 ? (
        <Text style={styles.ayuda}>{t('locality.minimumCharacters')}</Text>
      ) : null}
      {(() => {
        const recientesVisibles = (campoEnfocado || enfocarAlAbrir) && !seleccionada && consulta.trim().length < 2
          ? sugerenciasIniciales
              .filter(localidad => localidad.etiqueta.trim().length > 0)
              .filter(localidad => !localidadesExcluir.some(etiqueta => sameRoute(etiqueta, localidad.etiqueta)))
              .filter((localidad, indice, lista) =>
                lista.findIndex(otra => normalizarLocalidad(otra.etiqueta) === normalizarLocalidad(localidad.etiqueta)) === indice,
              )
              .slice(0, 5)
          : [];
        const listaVisible = resultados.length ? resultados : recientesVisibles;
        if (localidadResaltada) {
          return (
            <View style={styles.sugerencias}>
              <View
                style={[styles.resultado, styles.resultadoElegido]}
                accessibilityLabel={t('locality.selected').replace('{name}', localidadResaltada.etiqueta)}
              >
                {mostrarIcono ? <View style={styles.iconoResultado}><Icono nombre={icono} tamano={16} color={colors.primary} /></View> : null}
                <View style={styles.resultadoTexto}>
                  <Text style={styles.nombre}>{localidadResaltada.nombre}</Text>
                  {localidadResaltada.provincia && normalizarLocalidad(localidadResaltada.nombre) !== normalizarLocalidad(localidadResaltada.provincia)
                    ? <Text style={styles.provincia}>{localidadResaltada.provincia}</Text>
                    : null}
                </View>
                <Icono nombre="check" tamano={18} color={colors.primaryAction} />
              </View>
            </View>
          );
        }
        if (!listaVisible.length) return null;
        return (
          <View style={styles.sugerencias}>
            <Text
              accessibilityLiveRegion="polite"
              style={styles.tituloSugerencias}
            >
              {resultados.length
                ? resultados.length === 1
                  ? t('locality.searchResultsOne')
                  : t('locality.searchResults').replace('{count}', String(resultados.length))
                : t('locality.suggestions')}
            </Text>
            {listaVisible.map(localidad => (
              <FilaLocalidad
                key={localidad.id}
                localidad={localidad}
                consulta={resultados.length ? consulta : ''}
                icono={resultados.length ? (mostrarIcono ? icono : undefined) : 'clock'}
                onPress={() => elegir(localidad)}
              />
            ))}
          </View>
        );
      })()}
      {!seleccionada && consulta.trim().length >= 2 && !cargando && !resultados.length ? (
        <View style={styles.estadoBusqueda} accessibilityLiveRegion="polite">
          <Text style={styles.ayuda}>
            {error
              ? t('locality.catalogError')
              : t('locality.notFound').replace('{query}', consulta.trim())}
          </Text>
          {error ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('locality.retrySearch')}
              onPress={() => setIntentoBusqueda(actual => actual + 1)}
              style={styles.reintentar}
            >
              <Text style={styles.reintentarTexto}>{t('locality.retrySearch')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

    </View>
  );
}

/** Alias compatible con los usos existentes del autocompletado. */
export const LocalidadAutocomplete = SelectorLocalidad;

const styles = StyleSheet.create({
  contenedor: { marginBottom: spacing.sm, zIndex: 5 },
  campo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 56, paddingHorizontal: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, shadowOpacity: 0, shadowRadius: 0, elevation: 0 },
  campoConEspacioDerecho: { paddingRight: spacing.xl + spacing.md },
  campoEnfocado: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primaryAction, shadowOpacity: 0, elevation: 0 },
  campoRechazado: { backgroundColor: colors.dangerBg, borderWidth: 1, borderColor: colors.danger, shadowOpacity: 0, elevation: 0 },
  iconoBusqueda: { width: 34, height: 34, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.primarySoft },
  iconoBusquedaRechazada: { backgroundColor: colors.dangerBg },
  inputRechazado: { color: colors.danger },
  errorSeleccionLocalidad: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, marginTop: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.dangerBg },
  errorSeleccionLocalidadTexto: { flex: 1, color: colors.danger, fontSize: fontSize.sm, fontWeight: '700', lineHeight: 18 },
  botonLimpiar: { width: 40, height: 40, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.background, marginLeft: 2 },
  botonLimpiarPresionado: { backgroundColor: colors.primarySoft },
  // Reserva una columna al extremo derecho; el input termina antes de esa zona y no se pega a la lupa.
  iconoDerechaSlot: { width: 32, height: 40, flexShrink: 0, alignItems: 'center', justifyContent: 'center', marginLeft: 0 },
  input: { flex: 1, minWidth: 0, minHeight: 44, color: colors.ink, fontSize: fontSize.md, fontWeight: '500', paddingVertical: 0, includeFontPadding: false },
  // Deja una separación clara entre el campo de búsqueda y la localidad elegida/sugerencias.
  sugerencias: { marginTop: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden', zIndex: 30, shadowColor: '#14213D', shadowOpacity: 0.045, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  tituloSugerencias: { color: colors.text, fontSize: fontSize.sm, fontWeight: '600', letterSpacing: 0.4, paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.xs, textTransform: 'uppercase' },
  resultado: { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, backgroundColor: colors.surface },
  resultadoPresionado: { backgroundColor: colors.primarySoft },
  estadoBusqueda: { paddingVertical: spacing.sm },
  reintentar: { alignSelf: 'flex-start', minHeight: dimensions.touchTarget, justifyContent: 'center', paddingHorizontal: spacing.sm },
  reintentarTexto: { color: colors.primaryAction, fontWeight: '700', fontSize: fontSize.sm },
  resultadoElegido: { backgroundColor: colors.primarySoft, borderBottomColor: colors.border },
  iconoResultado: { width: 34, height: 34, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm },
  resultadoTexto: { flex: 1 },
  nombre: { color: colors.ink, fontSize: fontSize.md, fontWeight: '700' },
  provincia: { color: colors.text, fontSize: fontSize.sm, marginTop: 2 },
  ayuda: { color: colors.text, fontSize: fontSize.sm, paddingHorizontal: spacing.xs, paddingTop: spacing.xs },
});
