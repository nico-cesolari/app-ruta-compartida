// Archivo: mobile/src/presentation/components/asientos/EncabezadoSelectorAsientos.tsx
/**
 * Responsabilidad: muestra el título, las instrucciones y las plazas editables o disponibles.
 */
import { Text, View } from 'react-native';
import { Icono } from '../Icono';
import { colors } from '../../../core/theme/theme';
import { styles } from './SelectorAsientos.styles';
import type { ModoGestionAsientos, TipoVehiculoAsientos } from './ModeloSelectorAsientos';

interface Props {
  modoConductor?: ModoGestionAsientos;
  tipoVehiculo: TipoVehiculoAsientos;
  plazasLibres: number;
  compacto?: boolean;
}

export function EncabezadoSelectorAsientos({ modoConductor, tipoVehiculo, plazasLibres, compacto = false }: Props) {
  const titulo = modoConductor === 'no-disponible'
    ? 'Asientos no disponibles'
    : modoConductor === 'ocupado'
      ? 'Marcar asientos ocupados'
      : 'Elegí tus asientos';
  const iconoVehiculo = tipoVehiculo === 'auto' ? 'car-front' : tipoVehiculo === 'transporte' ? 'bus-front' : 'truck';
  const descripcion = modoConductor === 'no-disponible'
    ? 'Elegí qué plazas no ofrecer.'
    : modoConductor === 'ocupado'
      ? 'Marcá los lugares de tus acompañantes.'
      : 'Tocá los asientos que querés reservar.';

  return (
    <View style={[styles.encabezado, compacto && styles.encabezadoCompacto]}>
      <View style={styles.encabezadoTituloFila}>
        <View style={[styles.encabezadoIcono, compacto && styles.encabezadoIconoCompacto]}>
          <Icono nombre={iconoVehiculo} tamano={compacto ? 17 : 20} color={colors.primaryDark} />
        </View>
        <Text style={[styles.titulo, compacto && styles.tituloCompacto]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
          {titulo}
        </Text>
      </View>
      <View style={[styles.encabezadoDetalleFila, compacto && styles.encabezadoDetalleFilaCompacto]}>
        <Text style={[styles.subtitulo, compacto && styles.subtituloCompacto]} numberOfLines={compacto ? 1 : undefined}>{descripcion}</Text>
        <View style={[styles.disponiblesPill, compacto && styles.disponiblesPillCompacta]} accessibilityLabel={(modoConductor ? 'Plazas editables: ' : 'Asientos disponibles: ') + plazasLibres}>
          <Text style={styles.disponiblesTexto}>
            {modoConductor ? 'Editables' : 'Disponibles'} <Text style={styles.disponiblesNumero}>{plazasLibres}</Text>
          </Text>
        </View>
      </View>
    </View>
  );
}
