// Archivo: mobile/src/presentation/components/asientos/LeyendaEstadosAsientos.tsx
/**
 * Leyenda compacta y reutilizable de los estados del plano de asientos.
 */
import { Text, View } from 'react-native';
import type { ModoGestionAsientos } from './ModeloSelectorAsientos';
import { styles } from './SelectorAsientos.styles';

interface Props {
  modoConductor?: ModoGestionAsientos;
  compacto?: boolean;
}

export function LeyendaEstadosAsientos({ modoConductor, compacto = false }: Props) {
  return (
    <View style={[styles.leyenda, compacto && styles.leyendaCompacta]} accessibilityLabel="Leyenda de estados de asientos">
      <View style={[styles.itemLeyenda, compacto && styles.itemLeyendaCompacto]}>
        <View style={[styles.puntoLibre, compacto && styles.puntoCompacto]} />
        <Text style={[styles.textoLeyenda, compacto && styles.textoLeyendaCompacto]}>Libre</Text>
      </View>
      {!modoConductor ? (
        <View style={[styles.itemLeyenda, compacto && styles.itemLeyendaCompacto]}>
          <View style={[styles.puntoElegido, compacto && styles.puntoCompacto]}>
            <Text style={styles.puntoElegidoTil}>✓</Text>
          </View>
          <Text style={[styles.textoLeyenda, compacto && styles.textoLeyendaCompacto]}>Elegido</Text>
        </View>
      ) : null}
      {!modoConductor ? (
        <View style={[styles.itemLeyenda, compacto && styles.itemLeyendaCompacto]}>
          <View style={[styles.puntoConductor, compacto && styles.puntoCompacto]}>
            <Text style={styles.simboloConductor}>C</Text>
          </View>
          <Text style={[styles.textoLeyenda, compacto && styles.textoLeyendaCompacto]}>Conductor</Text>
        </View>
      ) : null}
      <View style={[styles.itemLeyenda, compacto && styles.itemLeyendaCompacto]}>
        <View style={[styles.puntoOcupado, compacto && styles.puntoCompacto]} />
        <Text style={[styles.textoLeyenda, compacto && styles.textoLeyendaCompacto]}>Ocupado</Text>
      </View>
      {!modoConductor ? (
        <>
          <View style={[styles.itemLeyenda, compacto && styles.itemLeyendaCompacto]}>
            <View style={[styles.puntoEstadoBloqueado, compacto && styles.puntoCompacto]}>
              <Text style={styles.simboloEstadoBloqueado}>R</Text>
            </View>
            <Text style={[styles.textoLeyenda, compacto && styles.textoLeyendaCompacto]}>Reservado</Text>
          </View>
          <View style={[styles.itemLeyenda, compacto && styles.itemLeyendaCompacto]}>
            <View style={[styles.puntoEstadoBloqueado, compacto && styles.puntoCompacto]}>
              <Text style={styles.simboloEstadoBloqueado}>…</Text>
            </View>
            <Text style={[styles.textoLeyenda, compacto && styles.textoLeyendaCompacto]}>Pendiente</Text>
          </View>
        </>
      ) : null}
      <View style={[styles.itemLeyenda, compacto && styles.itemLeyendaCompacto]}>
        <View style={[styles.puntoNoDisponible, compacto && styles.puntoCompacto]}>
          <Text style={styles.puntoNoDisponibleX}>×</Text>
        </View>
        <Text style={[styles.textoLeyenda, compacto && styles.textoLeyendaCompacto]}>No disponible</Text>
      </View>
    </View>
  );
}
