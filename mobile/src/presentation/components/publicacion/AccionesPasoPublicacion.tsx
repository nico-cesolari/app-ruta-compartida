// Archivo: mobile/src/presentation/components/publicacion/AccionesPasoPublicacion.tsx
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../../core/theme/design-system';
import { BotonPrincipal } from '../BotonPrincipal';

type PasoPublicacion = 1 | 2 | 3 | 4;
interface Props {
  paso: PasoPublicacion;
  guardando: boolean;
  continuarDeshabilitado?: boolean;
  onVolver: () => void;
  onContinuar: () => void;
}

/** Presenta las acciones de navegación y envío del paso activo. */
export function AccionesPasoPublicacion({ paso, guardando, continuarDeshabilitado = false, onVolver, onContinuar }: Props) {
  const etiquetaAccion = paso === 4 ? 'Publicar viaje' : paso === 3 ? 'Revisar publicación' : 'Continuar';
  const etiquetaAccesible = guardando ? 'Publicando viaje' : paso === 4
    ? 'Publicar viaje'
    : paso === 3 ? 'Continuar a la revisión final de la publicación'
      : paso === 1 ? 'Continuar al paso 2, vehículo y precio'
        : 'Continuar al paso 3, condiciones del viaje';

  return (
    <View style={styles.fila}>
      {paso > 1 ? (
        <BotonPrincipal
          titulo="Volver"
          accessibilityLabel={paso === 4 ? 'Volver al paso 3, condiciones' : paso === 3 ? 'Volver al paso 2, vehículo y precio' : 'Volver al paso 1, ruta'}
          onPress={onVolver}
          deshabilitado={guardando}
          secundario
          style={styles.volver}
          labelStyle={styles.textoVolver}
        />
      ) : null}
      <BotonPrincipal
        titulo={guardando ? 'Publicando…' : etiquetaAccion}
        accessibilityLabel={etiquetaAccesible}
        onPress={onContinuar}
        cargando={guardando}
        deshabilitado={guardando || continuarDeshabilitado}
        style={styles.continuar}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm, marginTop: spacing.xs },
  volver: { flex: 1, minHeight: 54, borderRadius: 16 },
  textoVolver: { color: colors.primaryDark, fontSize: 14, fontWeight: '700' },
  continuar: { flex: 2, minHeight: 54, borderRadius: 16 },
});
