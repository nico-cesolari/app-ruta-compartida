// Archivo: mobile/src/modules/reservas/presentation/components/BarraAccionesSolicitudesRecibidas.tsx
import React from 'react';
import { Text, View } from 'react-native';
import { colors } from '../../../../core/theme/design-system';
import { BotonAccion } from '../../../../presentation/components/BotonAccion';
import { Icono } from '../../../../presentation/components/Icono';
import { styles } from '../styles/Reservas.styles';

interface Props {
  visible: boolean;
  cantidad: number;
  procesando: boolean;
  onDecidir: (accion: 'aceptar' | 'rechazar') => void;
}

/** Acciones persistentes para responder solicitudes pendientes seleccionadas. */
export function BarraAccionesSolicitudesRecibidas({
  visible,
  cantidad,
  procesando,
  onDecidir,
}: Props) {
  if (!visible || cantidad < 1) return null;

  const etiquetaCantidad = `${cantidad} ${cantidad === 1 ? 'solicitud seleccionada' : 'solicitudes seleccionadas'}`;

  return (
    <View style={styles.barraAcciones}>
      <View style={styles.barraAccionesEncabezado}>
        <Icono nombre="check-circle" tamano={18} color={colors.primaryDark} />
        <View style={styles.flex}>
          <Text
            style={styles.barraAccionesTitulo}
            accessibilityLiveRegion="polite"
          >
            {etiquetaCantidad}
          </Text>
          <Text
            style={styles.barraAccionesDetalle}
            accessibilityLiveRegion="polite"
          >
            {procesando
              ? 'Procesando las solicitudes seleccionadas…'
              : 'Elegí cómo responder las solicitudes que seleccionaste.'}
          </Text>
        </View>
      </View>
      <View style={styles.fila}>
        <BotonAccion
          label="Rechazar"
          accessibilityLabel={`Rechazar ${etiquetaCantidad}`}
          accessibilityHint="Rechaza las solicitudes seleccionadas."
          variante="peligro"
          disabled={procesando}
          onPress={() => onDecidir('rechazar')}
          leadingIcon={<Icono nombre="x-circle" tamano={16} color={colors.danger} />}
          style={styles.botonRechazar}
          labelStyle={styles.botonRechazarTexto}
        />
        <BotonAccion
          label={`Aceptar (${cantidad})`}
          accessibilityLabel={`Aceptar ${etiquetaCantidad}`}
          accessibilityHint="Confirma las solicitudes seleccionadas."
          variante="principal"
          cargando={procesando}
          disabled={procesando}
          onPress={() => onDecidir('aceptar')}
          style={styles.botonPrincipal}
          labelStyle={styles.botonPrincipalTexto}
        />
      </View>
    </View>
  );
}
