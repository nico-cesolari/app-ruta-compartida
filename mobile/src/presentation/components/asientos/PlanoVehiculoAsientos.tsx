// Archivo: mobile/src/presentation/components/asientos/PlanoVehiculoAsientos.tsx
/**
 * Responsabilidad: compone la carrocería y las plazas dentro del plano del vehículo.
 * Los estados de cada plaza se delegan a AsientoVisual.
 */
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../../../core/theme/theme';
import { ALTO_PLANO_REFERENCIA } from './ModeloSelectorAsientos';
import { CENTRO_VOLANTE_X } from './TiposAsientos';
import type {
  GeometriaPlanoVehiculo,
  LayoutAsiento,
  ModoGestionAsientos,
} from './ModeloSelectorAsientos';
import { styles } from './SelectorAsientos.styles';
import { CarroceriaVehiculo } from './CarroceriaVehiculo';
import { AsientoVisual } from './AsientoVisual';

interface Props {
  geometria: GeometriaPlanoVehiculo;
  aspectoVehiculo: number;
  anchoMaximo: number;
  denso: boolean;
  idsBloqueados: ReadonlySet<string>;
  idsOcupados: ReadonlySet<string>;
  idsNoDisponibles: ReadonlySet<string>;
  idsReservados: ReadonlySet<string>;
  idsReservadosPendientes: ReadonlySet<string>;
  seleccionados: string[];
  numerosPorId: ReadonlyMap<string, number>;
  modoConductor?: ModoGestionAsientos;
  puedeElegir: boolean;
  deshabilitado: boolean;
  onTocar: (asiento: LayoutAsiento) => void;
  compacto?: boolean;
}

function RuedaCenital({ style }: { style: StyleProp<ViewStyle> }) {
  return <View pointerEvents="none" style={[styles.rueda, style]} />;
}

export function PlanoVehiculoAsientos({
  geometria,
  aspectoVehiculo,
  anchoMaximo,
  denso,
  idsBloqueados,
  idsOcupados,
  idsNoDisponibles,
  idsReservados,
  idsReservadosPendientes,
  seleccionados,
  numerosPorId,
  modoConductor,
  puedeElegir,
  deshabilitado,
  onTocar,
  compacto = false,
}: Props) {
  const escalaVertical = geometria.escalaVertical;
  const extensionCarroceria = geometria.altoPlano - ALTO_PLANO_REFERENCIA;
  const pasajeros = geometria.asientos.filter(asiento => asiento.rol !== 'conductor');
  const asientoConductor = geometria.asientos.find(asiento => asiento.rol === 'conductor');
  const centroVolante = asientoConductor
    ? asientoConductor.x + asientoConductor.width / 2
    : CENTRO_VOLANTE_X;
  const anchoVolante = 19;

  return (
    <View style={[
      styles.autoContenedor,
      compacto && styles.autoContenedorCompacto,
      { aspectRatio: aspectoVehiculo, maxWidth: anchoMaximo },
    ]}>
      <RuedaCenital style={[
        styles.ruedaLadoCarroceriaIzquierda, styles.ruedaIzquierdaDelantera,
        { top: `${13.5 * escalaVertical}%`, height: `${14 * escalaVertical}%` },
      ]} />
      <RuedaCenital style={[
        styles.ruedaLadoCarroceriaDerecha, styles.ruedaDerechaDelantera,
        { top: `${13.5 * escalaVertical}%`, height: `${14 * escalaVertical}%` },
      ]} />
      <RuedaCenital style={[
        styles.ruedaLadoCarroceriaIzquierda, styles.ruedaIzquierdaTrasera,
        { bottom: `${13.5 * escalaVertical}%`, height: `${14 * escalaVertical}%` },
      ]} />
      <RuedaCenital style={[
        styles.ruedaLadoCarroceriaDerecha, styles.ruedaDerechaTrasera,
        { bottom: `${13.5 * escalaVertical}%`, height: `${14 * escalaVertical}%` },
      ]} />
      <View pointerEvents="none" style={[
        styles.espejo, styles.espejoIzquierdo,
        { top: `${30 * escalaVertical}%`, height: `${4 * escalaVertical}%` },
      ]} />
      <View pointerEvents="none" style={[
        styles.espejo, styles.espejoDerecho,
        { top: `${30 * escalaVertical}%`, height: `${4 * escalaVertical}%` },
      ]} />
      <View style={styles.carroceria}>
        <CarroceriaVehiculo
          geometria={geometria}
          extensionCarroceria={extensionCarroceria}
        />
        <View pointerEvents="none" style={[
          styles.volantePosicion,
          {
            left: `${centroVolante - anchoVolante / 2}%`,
            width: `${anchoVolante}%`,
            top: `${32.5 * escalaVertical}%`,
            height: `${7 * escalaVertical}%`,
          },
        ]}>
          <Svg width={25} height={25} viewBox="0 0 24 24">
            <Circle cx={12} cy={12} r={8.2} stroke={colors.textMuted} strokeWidth={1.8} fill="none" />
            <Path d="M12 14v5M5.1 9.5 10.3 11.4M18.9 9.5 13.7 11.4" stroke={colors.textMuted} strokeWidth={1.6} strokeLinecap="round" />
          </Svg>
        </View>
        {geometria.asientos.map(asiento => {
          const esConductor = asiento.rol === 'conductor';
          const ocupado = !esConductor && idsOcupados.has(asiento.id);
          return (
            <AsientoVisual
              key={asiento.id}
              asiento={asiento}
              numero={numerosPorId.get(asiento.id) ?? 0}
              numeroAlternativo={Math.max(1, pasajeros.findIndex(p => p.id === asiento.id) + 1)}
              denso={denso}
              modoConductor={modoConductor}
              seleccionado={seleccionados.includes(asiento.id)}
              bloqueado={idsBloqueados.has(asiento.id)}
              noDisponible={!esConductor && idsNoDisponibles.has(asiento.id)}
              ocupado={ocupado}
              reservado={!esConductor && idsReservados.has(asiento.id)}
              pendiente={!esConductor && idsReservadosPendientes.has(asiento.id) && !ocupado}
              puedeElegir={puedeElegir}
              deshabilitado={deshabilitado}
              onPress={() => onTocar(asiento)}
            />
          );
        })}
      </View>
    </View>
  );
}
