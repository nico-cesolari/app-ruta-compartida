// Archivo: mobile/src/presentation/components/IndicadorPasosAltaConductor.tsx
/** Indicador accesible del avance de habilitación de conductor. */
import React from 'react';
import { Text, View } from 'react-native';
import { colors } from '../../core/theme/theme';
import { Icono } from './Icono';
import { styles } from '../styles/PantallaRoles.styles';

interface Props { pasoActual: 1 | 2; }

export function IndicadorPasosAltaConductor({ pasoActual }: Props) {
  const etiquetas = ['Licencia', 'Confirmación'];
  return (
    <View
      style={styles.pasosAlta}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: 2, now: pasoActual }}
    >
      {etiquetas.map((etiqueta, indice) => {
        const paso = (indice + 1) as 1 | 2;
        const completado = pasoActual > paso;
        const activo = pasoActual >= paso;
        return (
          <React.Fragment key={paso}>
            <View style={styles.pasoAltaItem}>
              <View style={[styles.pasoAltaCirculo, activo && styles.pasoAltaCirculoActivo]}>
                {completado
                  ? <Icono nombre="check" tamano={13} color={colors.onPrimary} />
                  : <Text style={[styles.pasoAltaNumero, activo && styles.pasoAltaNumeroActivo]}>{paso}</Text>}
              </View>
              <Text style={[styles.pasoAltaEtiqueta, pasoActual === paso && styles.pasoAltaEtiquetaActiva]}>
                {etiqueta}
              </Text>
            </View>
            {indice < 1 ? (
              <View style={[styles.pasoAltaLinea, pasoActual > paso && styles.pasoAltaLineaActiva]} />
            ) : null}
          </React.Fragment>
        );
      })}
    </View>
  );
}
