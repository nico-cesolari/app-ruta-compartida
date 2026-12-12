// Archivo: mobile/src/presentation/components/inicio/SeccionEventosInicio.tsx
import React, { useMemo, useState } from 'react';
import ReanimatedAnimated, { FadeIn } from 'react-native-reanimated';
import { FlatList, Pressable, Text, View, useWindowDimensions } from 'react-native';
import type { Evento } from '../../../modules/eventos';
import { CATEGORIAS_EVENTO, coincideCategoriaEvento, type CategoriaEvento } from '../../../core/utils/categoriasEvento';
import { colors } from '../../../core/theme/theme';
import { usePreferenciaMovimientoReducido } from '../../hooks/usePreferenciaMovimientoReducido';
import { EventoPortada } from '../EventoPortada';
import { Icono } from '../Icono';
import { styles } from '../../styles/PantallaInicio.styles';

interface Props {
  eventos: Evento[];
  cargando: boolean;
  onAbrirEvento: (evento: Evento) => void;
  onVerTodos: () => void;
  mostrarAccionVerTodos?: boolean;
}

/** Presenta eventos y permite filtrar categorías sin perder el contexto del catálogo. */
export function SeccionEventosInicio({ eventos, cargando, onAbrirEvento, onVerTodos, mostrarAccionVerTodos = true }: Props) {
  const reducirMovimiento = usePreferenciaMovimientoReducido();
  const { width: anchoPantalla } = useWindowDimensions();
  const anchoTarjetaEvento = Math.min(292, Math.max(240, anchoPantalla - 96));
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<CategoriaEvento>('todos');

  const categoriasDisponibles = CATEGORIAS_EVENTO;
  // Si el catálogo cambia y desaparece una categoría, no dejamos un filtro huérfano activo.
  const categoriaActiva = categoriasDisponibles.some(categoria => categoria.id === categoriaSeleccionada)
    ? categoriaSeleccionada
    : 'todos';

  const eventosFiltrados = useMemo(
    () => eventos
      .filter(evento => coincideCategoriaEvento(
        `${evento.nombre} ${evento.descripcion ?? ''}`,
        categoriaActiva,
      ))
      .slice(0, 8),
    [eventos, categoriaActiva],
  );

  if (cargando) {
    return (
      <View style={styles.eventosCercanos} accessibilityLabel="Cargando eventos" accessibilityRole="progressbar">
        <CabeceraEventos subtitulo="Buscando planes cerca tuyo…" />
        <View style={styles.filaSkeletonEventos}>
          <View style={styles.eventoSkeleton} />
          <View style={styles.eventoSkeleton} />
        </View>
      </View>
    );
  }

  if (!eventos.length) return null;

  return (
    <View style={styles.eventosCercanos}>
      <CabeceraEventos
        subtitulo="Planes y encuentros para tu próximo viaje"
        cantidad={eventosFiltrados.length}
      />
      <View accessibilityRole="radiogroup" accessibilityLabel="Filtrar eventos por categoría" style={styles.categoriasCarrusel}>
        {categoriasDisponibles.map(categoria => {
          const activa = categoriaActiva === categoria.id;
          return (
            <Pressable
              key={categoria.id}
              accessibilityRole="radio"
              accessibilityLabel={`Filtrar eventos por ${categoria.etiqueta}`}
              accessibilityState={{ selected: activa }}
              accessibilityHint={activa ? 'Esta categoría ya está seleccionada' : `Mostrar eventos de ${categoria.etiqueta.toLowerCase()}`}
              onPress={() => setCategoriaSeleccionada(categoria.id)}
              style={({ pressed }) => [
                styles.chipCategoria,
                activa && styles.chipCategoriaActiva,
                pressed && styles.chipCategoriaPresionado,
              ]}
            >
              <Text style={[styles.chipCategoriaTexto, activa && styles.chipCategoriaTextoActivo]}>
                {categoria.etiqueta}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {eventosFiltrados.length ? (
        <>
          <FlatList
            horizontal
            nestedScrollEnabled
            scrollEnabled
            showsHorizontalScrollIndicator={false}
            data={eventosFiltrados}
            keyExtractor={evento => evento.id}
            initialNumToRender={4}
            maxToRenderPerBatch={4}
            windowSize={3}
            updateCellsBatchingPeriod={50}
            contentContainerStyle={styles.eventosCarrusel}
            keyboardShouldPersistTaps="always"
            renderItem={({ item: evento }) => (
              <ReanimatedAnimated.View
                entering={reducirMovimiento === false ? FadeIn.duration(130) : undefined}
              >
                <Pressable
                  onPress={() => onAbrirEvento(evento)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ver viajes a este evento: ${evento.nombre}`}
                  accessibilityHint="Abre el detalle del evento y los viajes asociados."
                  style={({ pressed }) => [styles.eventoTarjeta, { width: anchoTarjetaEvento }, pressed && styles.eventoTarjetaPresionado]}
                >
                  <EventoPortada evento={evento} altura={230} />
                  <View style={styles.eventoTarjetaAccion}>
                    <Text style={styles.eventoTarjetaAccionTexto}>Ver viajes a este evento</Text>
                    <Icono nombre="arrow-right" tamano={15} color={colors.primaryDark} />
                  </View>
                </Pressable>
              </ReanimatedAnimated.View>
            )}
          />
          {mostrarAccionVerTodos ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Explorar todos los eventos"
            onPress={onVerTodos}
            style={({ pressed }) => [styles.verTodosEventos, pressed && styles.eventosVerTodosPresionado]}
          >
            <Text style={styles.verTodosTexto}>Explorar todos los eventos</Text>
            <Icono nombre="arrow-right" tamano={17} color={colors.primary} />
          </Pressable>
          ) : null}
        </>
      ) : (
        <View style={styles.eventosVacioEstado}>
          <View style={styles.eventosVacioIcono}>
            <Icono nombre="calendar" tamano={21} color={colors.primaryDark} />
          </View>
          <Text style={styles.eventosVacios}>No hay eventos de esta categoría por ahora.</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver todos los eventos"
            onPress={() => setCategoriaSeleccionada('todos')}
            style={styles.verTodosEventos}
          >
            <Text style={styles.verTodosTexto}>Ver todas las categorías</Text>
            <Icono nombre="arrow-right" tamano={17} color={colors.primary} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

function CabeceraEventos({ subtitulo, cantidad }: { subtitulo: string; cantidad?: number }) {
  return (
    <View style={styles.eventosCabecera}>
      <View style={styles.eventosIcono}>
        <Icono nombre="calendar" tamano={20} color={colors.primary} />
      </View>
      <View style={styles.eventosTituloGrupo}>
        <Text style={styles.seccion}>Eventos destacados</Text>
        <Text style={styles.eventosSubtitulo}>{subtitulo}</Text>
      </View>
      {cantidad !== undefined ? (
        <View style={styles.eventosCantidad}>
          <Text style={styles.eventosCantidadTexto}>{cantidad}</Text>
        </View>
      ) : null}
    </View>
  );
}
