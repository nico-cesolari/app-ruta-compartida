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
        <ReanimatedAnimated.View entering={reducirMovimiento === false ? FadeIn.duration(180) : undefined}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Regresar"
            accessibilityHint="Cierra el buscador y vuelve a los atajos."
            onPress={onCerrarBusqueda}
            style={({ pressed }) => [stylesRegresar.boton, pressed && stylesRegresar.presionado]}
          >
            <Icono nombre="chevron-left" tamano={17} color={colors.primaryDark} />
            <Text style={stylesRegresar.texto}>Regresar</Text>
          </Pressable>

          <View style={styles.filtros}>
            <View style={styles.filaMasFiltros}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: filtros.masFiltros }}
                accessibilityLabel={filtros.masFiltros
                  ? t('home.hideMoreFilters')
                  : filtros.cantidadActivos > 0
                    ? t('home.moreFiltersActive').replace('{count}', String(filtros.cantidadActivos))
                    : t('home.showMoreFilters')}
                hitSlop={6}
                accessibilityHint={filtros.masFiltros
                  ? 'Oculta los criterios opcionales de búsqueda.'
                  : 'Permite ajustar horario, precio, vehículo, mascotas, paquetes y eventos.'}
                onPress={filtros.onAlternar}
                style={({ pressed }) => [
                  styles.masFiltrosBoton,
                  (filtros.masFiltros || filtros.cantidadActivos > 0) && styles.masFiltrosBotonActivo,
                  pressed && styles.masFiltrosBotonPresionado,
                ]}
              >
                <Icono nombre="sliders" tamano={16} color={colors.primaryDark} />
                <Text style={[
                  styles.masFiltrosTexto,
                  (filtros.masFiltros || filtros.cantidadActivos > 0) && styles.masFiltrosTextoActivo,
                ]}>
                  {t('home.moreFilters')}
                </Text>
                {filtros.cantidadActivos > 0 && (
                  <View style={styles.masFiltrosContador}>
                    <Text style={styles.masFiltrosContadorTexto}>{filtros.cantidadActivos}</Text>
                  </View>
                )}
                <Icono nombre={filtros.masFiltros ? 'chevron-up' : 'chevron-down'} tamano={15} color={colors.primaryDark} />
              </Pressable>

              {filtros.hayFiltrosParaBorrar && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('home.clearFilters')}
                  onPress={filtros.onLimpiar}
                  style={({ pressed }) => [
                    styles.limpiarFiltrosBoton,
                    pressed && styles.limpiarFiltrosBotonPresionado,
                  ]}
                >
                  <Text style={styles.limpiarFiltrosTexto}>{t('home.clear')}</Text>
                </Pressable>
              )}
            </View>

            <FormularioRutaInicio {...formulario} />

            {(ruta.destinosIguales || ruta.rechazada) && (
              <ReanimatedAnimated.View
                entering={reducirMovimiento === false ? FadeIn.duration(180) : undefined}
                style={styles.errorRuta}
              >
                <Icono nombre="alert-circle" tamano={17} color={colors.danger} />
                <Text style={styles.errorRutaTexto}>
                  {ruta.rechazada
                    ? t('home.sameLocalityError')
                    : t('home.distinctEndpointsError')}
                </Text>
              </ReanimatedAnimated.View>
            )}
          </View>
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

const stylesRegresar = StyleSheet.create({
  boton: { minHeight: 36, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: spacing.xs, marginBottom: spacing.xs, borderRadius: radius.md },
  presionado: { opacity: 0.68, transform: [{ translateX: -2 }] },
  texto: { color: colors.primaryDark, fontSize: 13, lineHeight: 18, fontWeight: '700' },
});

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
