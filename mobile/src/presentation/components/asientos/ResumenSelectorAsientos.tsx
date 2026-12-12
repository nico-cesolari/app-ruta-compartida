// Archivo: mobile/src/presentation/components/asientos/ResumenSelectorAsientos.tsx
/**
 * Responsabilidad: explica los estados de las plazas y resume selección e importe.
 */
import { Text, View } from 'react-native';
import { formatearPrecio } from '../../../core/utils/formato';
import { styles } from './SelectorAsientos.styles';
import { LeyendaEstadosAsientos } from './LeyendaEstadosAsientos';
import type { ModoGestionAsientos } from './ModeloSelectorAsientos';

interface Props {
  modoConductor?: ModoGestionAsientos;
  textoCantidad: string;
  precioPorAsiento: number;
  monedaCodigo?: string;
  monedaDecimales?: number;
  mostrarResumenSeleccion?: boolean;
  mostrarPrecioPorAsiento?: boolean;
  mostrarLeyenda?: boolean;
  compacto?: boolean;
}

export function ResumenSelectorAsientos({
  modoConductor,
  textoCantidad,
  precioPorAsiento,
  monedaCodigo,
  monedaDecimales,
  mostrarResumenSeleccion = true,
  mostrarPrecioPorAsiento = true,
  mostrarLeyenda = true,
  compacto = false,
}: Props) {
  return (
    <>
      {mostrarLeyenda ? <LeyendaEstadosAsientos modoConductor={modoConductor} compacto={compacto} /> : null}
      {mostrarResumenSeleccion ? (
        <View
          style={styles.resumen}
          accessibilityLiveRegion="polite"
          accessibilityLabel={modoConductor || !mostrarPrecioPorAsiento
            ? textoCantidad
            : `${textoCantidad}. Precio por asiento: ${formatearPrecio(precioPorAsiento, monedaCodigo, monedaDecimales)}`}
        >
          <View style={styles.resumenIzquierda}>
            <Text style={styles.textoResumen}>{textoCantidad}</Text>
          </View>
          {!modoConductor && mostrarPrecioPorAsiento ? (
            <Text style={styles.precioPorAsiento}>{formatearPrecio(precioPorAsiento, monedaCodigo, monedaDecimales)} c/u</Text>
          ) : null}
        </View>
      ) : null}
    </>
  );
}
