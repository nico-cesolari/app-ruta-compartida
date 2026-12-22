// Archivo: mobile/src/modules/viajes/presentation/AccionBusquedaViajes.tsx
/**
 * Acción primaria persistente del flujo de búsqueda de viajes.
 * Conserva un único botón fijo y libera espacio visual para resultados y eventos.
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, spacing } from '../../../core/theme/theme';
import { BotonAccion } from '../../../presentation/components/BotonAccion';
import { Icono } from '../../../presentation/components/Icono';

interface Props {
  etiqueta: string;
  cargando?: boolean;
  deshabilitado?: boolean;
  reducirMovimiento?: boolean | null;
  onBuscar: () => void;
}

/** Presenta el botón persistente sin duplicar el recorrido ni el formulario. */
export function AccionBusquedaViajes({
  etiqueta,
  cargando = false,
  deshabilitado = false,
  reducirMovimiento = null,
  onBuscar,
}: Props) {
  const escala = useRef(new Animated.Value(1)).current;
  const anteriorDeshabilitado = useRef(true);

  useEffect(() => {
    if (deshabilitado) {
      anteriorDeshabilitado.current = true;
      return;
    }

    if (reducirMovimiento !== false) {
      escala.setValue(1);
      anteriorDeshabilitado.current = false;
      return;
    }

    if (!anteriorDeshabilitado.current) return;

    anteriorDeshabilitado.current = false;

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
      () => undefined,
    );

    Animated.sequence([
      Animated.timing(escala, {
        toValue: 1.012,
        duration: 70,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(escala, {
        toValue: 1,
        duration: 90,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [deshabilitado, reducirMovimiento, escala]);

  /** Ejecuta la búsqueda con una respuesta háptica ligera. */
  const buscar = () => {
    if (deshabilitado || cargando) return;

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
      () => undefined,
    );

    onBuscar();
  };

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        estilos.contenedor,
        { transform: [{ scaleY: escala }] },
      ]}
    >
      <BotonAccion
        label={etiqueta || 'Buscar viajes'}
        accessibilityLabel={
          deshabilitado
            ? 'Buscar viajes. Elegí un destino para continuar.'
            : 'Buscar viajes'
        }
        accessibilityHint="Consulta los viajes que coinciden con el recorrido y los filtros seleccionados."
        onPress={buscar}
        cargando={cargando}
        disabled={deshabilitado}
        leadingIcon={
          <Icono nombre="search" tamano={20} color={colors.onPrimary} />
        }
        style={estilos.accion}
        labelStyle={{
          fontSize: 17,
          lineHeight: 22,
          fontWeight: '600',
        }}
      />
    </Animated.View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    width: '100%',
    marginHorizontal: 0,
    marginTop: 10,
    marginBottom: spacing.xs,
    borderWidth: 1,
    borderColor: 'blue',
  },

  accion: {
    width: '100%',
    height: 52,
    minHeight: 52,
    borderRadius: 26,
    borderWidth: 1, 
    borderColor: 'lime',
  },
});