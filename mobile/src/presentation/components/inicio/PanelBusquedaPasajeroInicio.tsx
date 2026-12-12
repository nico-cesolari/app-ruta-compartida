// Archivo: mobile/src/presentation/components/inicio/PanelBusquedaPasajeroInicio.tsx
/**
 * Responsabilidad: compone el panel de búsqueda para pasajeros.
 * No consulta datos ni conserva estado; recibe modelo y acciones desde Inicio.
 */
import type { ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { colors } from '../../../core/theme/design-system';
import { BusquedasRecientesInicio } from './BusquedasRecientesInicio';
import { FormularioRutaInicio } from './FormularioRutaInicio';
import { Icono } from '../Icono';
import { styles } from '../../styles/PantallaInicio.styles';

interface Props {
  filtros: {
    masFiltros: boolean;
    cantidadActivos: number;
    hayFiltrosParaBorrar: boolean;
    onAlternar: () => void;
    onLimpiar: () => void;
  };
  formulario: ComponentProps<typeof FormularioRutaInicio>;
  errorRuta: string | null;
  busquedas: ComponentProps<typeof BusquedasRecientesInicio>;
}

/** Mantiene juntas las piezas visuales que pertenecen a la misma búsqueda. */
export function PanelBusquedaPasajeroInicio({
  filtros,
  formulario,
  errorRuta,
  busquedas,
}: Props) {
  return (
    <>
      <View style={styles.filtros}>
        <View style={styles.filaMasFiltros}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: filtros.masFiltros }}
            accessibilityHint={filtros.masFiltros
              ? 'Oculta los criterios opcionales de búsqueda.'
              : 'Permite filtrar por horario, precio, vehículo, mascotas, paquetes o eventos.'}
            hitSlop={6}
            accessibilityLabel={filtros.masFiltros
              ? 'Ocultar filtros adicionales'
              : filtros.cantidadActivos > 0
                ? 'Mostrar filtros adicionales, ' + filtros.cantidadActivos + ' activos'
                : 'Mostrar filtros adicionales'}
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
            ]}>Más filtros</Text>
            {filtros.cantidadActivos > 0 ? (
              <View style={styles.masFiltrosContador}>
                <Text style={styles.masFiltrosContadorTexto}>{filtros.cantidadActivos}</Text>
              </View>
            ) : null}
            <Icono
              nombre={filtros.masFiltros ? 'chevron-up' : 'chevron-down'}
              tamano={15}
              color={colors.primaryDark}
            />
          </Pressable>
          {filtros.hayFiltrosParaBorrar ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Limpiar filtros"
              accessibilityHint="Quita todos los filtros adicionales que estén aplicados."
              hitSlop={6}
              onPress={filtros.onLimpiar}
              style={({ pressed }) => [
                styles.limpiarFiltrosBoton,
                pressed && styles.limpiarFiltrosBotonPresionado,
              ]}
            >
              <Text style={styles.limpiarFiltrosTexto}>Limpiar</Text>
            </Pressable>
          ) : null}
        </View>

        <FormularioRutaInicio {...formulario} />

        {errorRuta ? (
          <Animated.View entering={FadeIn.duration(180)} style={styles.errorRuta}>
            <Icono nombre="alert-circle" tamano={17} color={colors.danger} />
            <Text style={styles.errorRutaTexto}>{errorRuta}</Text>
          </Animated.View>
        ) : null}

        <BusquedasRecientesInicio {...busquedas} />
      </View>
    </>
  );
}
