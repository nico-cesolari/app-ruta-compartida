// Archivo: mobile/src/presentation/components/inicio/ContenidoPasajeroInicio.tsx
import React, { type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ReanimatedAnimated, { FadeIn } from 'react-native-reanimated';
import { styles } from '../../styles/PantallaInicio.styles';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { Icono } from '../Icono';
import { FormularioRutaInicio } from './FormularioRutaInicio';
import { BusquedasRecientesInicio } from './BusquedasRecientesInicio';
import { ResultadosViajesInicio } from './ResultadosViajesInicio';
import { AccesoBusquedaInicio } from './AccesoBusquedaInicio';
import { IconoFiltros } from './IconoFiltros';
import { busqueda } from '../../styles/BusquedaPasajero.styles';
import { useIdioma } from '../../context/IdiomaContext';
import { AccionBusquedaViajes } from '../../../modules/viajes/presentation/AccionBusquedaViajes';
import { usePreferenciaMovimientoReducido } from '../../hooks/usePreferenciaMovimientoReducido';

type Props = {
  busquedaAbierta: boolean;
  atajos?: React.ReactNode;
  onAbrirBusqueda: () => void;
  onCerrarBusqueda: () => void;
  onVerTodosEventos: () => void;
  filtros: {
    masFiltros: boolean;
    cantidadActivos: number;
    hayFiltrosParaBorrar: boolean;
    onAlternar: () => void;
    onLimpiar: () => void;
  };
  formulario: ComponentProps<typeof FormularioRutaInicio>;
  ruta: {
    rechazada: boolean;
    destinosIguales: boolean;
  };
  busquedas: ComponentProps<typeof BusquedasRecientesInicio>;
  resultados: ComponentProps<typeof ResultadosViajesInicio>;
  accionBusqueda: {
    visible: boolean;
    etiqueta: string;
    cargando: boolean;
    deshabilitado: boolean;
    reducirMovimiento: boolean | null;
    onBuscar: () => void;
  };
  soloBuscador?: boolean;
};

/** Compone el inicio del pasajero o el buscador independiente del conductor. */
export function ContenidoPasajeroInicio({
  busquedaAbierta,
  atajos = null,
  onAbrirBusqueda,
  onCerrarBusqueda,
  onVerTodosEventos,
  filtros,
  formulario,
  ruta,
  busquedas,
  resultados,
  accionBusqueda,
  soloBuscador = false,
}: Props) {
  const { t } = useIdioma();
  const reducirMovimiento = usePreferenciaMovimientoReducido();
  const hayResultadosEncontrados = Boolean(
    resultados.resultadosCorrespondenALaBusqueda && resultados.viajes.length > 0,
  );

  return (
    <>
      {busquedaAbierta && (
        <ReanimatedAnimated.View
          entering={reducirMovimiento === false ? FadeIn.duration(180) : undefined}
          style={styles.contenedorBuscador}
        >
          <View style={[styles.filaMasFiltros, busqueda.filaFiltros]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: filtros.masFiltros }}
              accessibilityLabel={
                filtros.masFiltros
                  ? 'Ocultar filtros'
                  : filtros.cantidadActivos > 0
                    ? `Mostrar filtros. ${filtros.cantidadActivos} activos`
                    : 'Mostrar filtros'
              }
              accessibilityHint="Permite ajustar los criterios opcionales del viaje."
              hitSlop={6}
              onPress={filtros.onAlternar}
              style={({ pressed }) => [
                styles.masFiltrosBoton,
                busqueda.botonFiltros,
                filtros.masFiltros && styles.masFiltrosBotonActivo,
                pressed && styles.masFiltrosBotonPresionado,
              ]}
            >
              <IconoFiltros />

              <Text style={[
                styles.masFiltrosTexto,
                busqueda.textoFiltros,
                filtros.masFiltros && styles.masFiltrosTextoActivo,
              ]}>
                Filtros
              </Text>

              {filtros.cantidadActivos > 0 && (
                <View style={styles.masFiltrosContador}>
                  <Text style={styles.masFiltrosContadorTexto}>
                    {filtros.cantidadActivos}
                  </Text>
                </View>
              )}

              <Icono
                nombre={filtros.masFiltros ? 'chevron-up' : 'chevron-down'}
                tamano={16}
                color={colors.ink}
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Limpiar filtros"
              accessibilityState={{
                disabled: !filtros.hayFiltrosParaBorrar,
              }}
              disabled={!filtros.hayFiltrosParaBorrar}
              onPress={filtros.onLimpiar}
              style={({ pressed }) => [
                styles.limpiarFiltrosBoton,
                busqueda.botonLimpiar,
                pressed && filtros.hayFiltrosParaBorrar && styles.limpiarFiltrosBotonPresionado,
              ]}
            >
              <Text style={[styles.limpiarFiltrosTexto, busqueda.textoLimpiar]}>
                {t('home.clear')}
              </Text>
            </Pressable>
          </View>

          {/* Formulario completo: ruta, fecha y pasajeros. */}
          <FormularioRutaInicio {...formulario} />

          {(ruta.destinosIguales || ruta.rechazada) && (
            <ReanimatedAnimated.View
              entering={reducirMovimiento === false ? FadeIn.duration(180) : undefined}
              style={styles.errorRuta}
            >
              <Icono
                nombre="alert-circle"
                tamano={17}
                color={colors.danger}
              />
              <Text style={styles.errorRutaTexto}>
                {ruta.rechazada
                  ? t('home.sameLocalityError')
                  : t('home.distinctEndpointsError')}
              </Text>
            </ReanimatedAnimated.View>
          )}
        </ReanimatedAnimated.View>
      )}
      {!soloBuscador && (
        <>
          {/* La tarjeta permanece montada mientras se utiliza el buscador. */}
          {!busquedaAbierta && (
            <AccesoBusquedaInicio onPress={onAbrirBusqueda} />
          )}

          {!busquedaAbierta && atajos}

          {!busquedaAbierta && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('home.exploreEvents')}
              accessibilityHint={t('home.eventsAccessibilityHint')}
              onPress={onVerTodosEventos}
              style={({ pressed }) => [stylesAtajos.eventos, pressed && stylesAtajos.presionado]}
            >
              <View style={stylesAtajos.eventosIcono}>
                <Icono nombre="tag" tamano={23} color={colors.primaryAction} />
              </View>
              <View style={stylesAtajos.eventosTextos}>
                <Text style={stylesAtajos.eventosTitulo}>{t('home.exploreEvents')}</Text>
                <Text style={stylesAtajos.eventosDetalle}>{t('home.exploreEventsDescription')}</Text>
              </View>
              <View style={stylesAtajos.eventosAccion}>
                <Icono nombre="arrow-right" tamano={19} color={colors.ink} />
              </View>
            </Pressable>
          )}
        </>
      )}

      {busquedaAbierta && accionBusqueda.visible && (
        <AccionBusquedaViajes
          etiqueta={accionBusqueda.etiqueta}
          cargando={accionBusqueda.cargando}
          deshabilitado={accionBusqueda.deshabilitado}
          reducirMovimiento={accionBusqueda.reducirMovimiento}
          onBuscar={accionBusqueda.onBuscar}
        />
      )}

      {busquedaAbierta && !hayResultadosEncontrados && (
        <BusquedasRecientesInicio {...busquedas} />
      )}

      {busquedaAbierta && (
        resultados.resultadosCorrespondenALaBusqueda ||
        resultados.cargando ||
        Boolean(resultados.error)
      ) && <ResultadosViajesInicio {...resultados} />}
    </>
  );
}

const stylesAtajos = StyleSheet.create({
  eventos: {
    minHeight: 82, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    marginBottom: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.primarySoftSurface, overflow: 'hidden',
  },
  eventosIcono: {
    width: 46, height: 46, flexShrink: 0, alignItems: 'center', justifyContent: 'center',
    borderRadius: 23, backgroundColor: colors.primarySoft,
  },
  eventosTextos: { flex: 1, minWidth: 0, gap: 3 },
  eventosTitulo: { color: colors.ink, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  eventosDetalle: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  eventosAccion: {
    width: 38, height: 38, flexShrink: 0, alignItems: 'center', justifyContent: 'center',
    borderRadius: 19, backgroundColor: colors.surface,
  },
  presionado: { opacity: 0.76, transform: [{ scale: 0.99 }] },
});
