// Archivo: mobile/src/presentation/components/asientos/AsientoVisual.tsx
/**
 * Responsabilidad: representa una plaza del vehículo y su estado interactivo.
 * No conoce la geometría general del plano ni las reglas de actualización.
 */
import { Pressable, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../../core/theme/theme';
import type { LayoutAsiento, ModoGestionAsientos } from './ModeloSelectorAsientos';
import { styles } from './SelectorAsientos.styles';

interface Props {
  asiento: LayoutAsiento;
  numero: number;
  numeroAlternativo: number;
  denso: boolean;
  modoConductor?: ModoGestionAsientos;
  seleccionado: boolean;
  bloqueado: boolean;
  noDisponible: boolean;
  ocupado: boolean;
  reservado: boolean;
  pendiente: boolean;
  puedeElegir: boolean;
  deshabilitado: boolean;
  onPress: () => void;
}

/** Un único estado visual se comparte entre el relleno, el borde y el anuncio accesible. */
export function AsientoVisual({
  asiento,
  numero,
  numeroAlternativo,
  denso,
  modoConductor,
  seleccionado,
  bloqueado,
  noDisponible,
  ocupado,
  reservado,
  pendiente,
  puedeElegir,
  deshabilitado,
  onPress,
}: Props) {
  const esConductor = asiento.rol === 'conductor';
  const ocupadoVisual = esConductor || bloqueado || noDisponible || ocupado || reservado || pendiente;
  const elegido = !modoConductor && !esConductor && seleccionado && !ocupadoVisual;
  const bloqueadoNormal = ocupadoVisual;
  const etiquetaConductor = 'Conductor';
  const etiquetaEstado = esConductor
    ? `${etiquetaConductor.toLocaleLowerCase('es-AR')}, asiento del conductor, no seleccionable`
    : elegido
      ? 'elegido'
      : noDisponible
        ? 'no disponible'
        : reservado
          ? 'reservado'
          : pendiente
            ? 'pendiente de confirmación'
            : ocupadoVisual
          ? 'ocupado'
          : 'libre';
  const deshabilitadoAsiento = deshabilitado || esConductor || (
    modoConductor === 'no-disponible'
      ? bloqueado || reservado || pendiente || ocupado
      : modoConductor === 'ocupado'
        ? bloqueado || noDisponible || reservado || pendiente
        : bloqueadoNormal || (!elegido && !puedeElegir)
  );
  const fondo = ocupadoVisual ? colors.seatOccupied : elegido ? colors.primaryAction : colors.primarySoft;
  const borde = ocupadoVisual ? colors.seatOccupiedBorder : elegido ? colors.primaryAction : colors.primary;
  const detalle = ocupadoVisual ? colors.seatOccupiedText : elegido ? colors.onPrimary : colors.primary;

  return (
    <Pressable
      key={asiento.id}
      hitSlop={denso ? 2 : 8}
      accessibilityRole="button"
      accessibilityLabel={esConductor ? `${etiquetaConductor}, asiento del conductor, no seleccionable` : `Asiento ${numero || numeroAlternativo}, ${etiquetaEstado}`}
      accessibilityState={{ disabled: deshabilitadoAsiento, selected: elegido }}
      disabled={deshabilitadoAsiento}
      onPress={onPress}
      style={({ pressed }) => [
        styles.asiento,
        {
          left: `${asiento.x}%`,
          top: `${asiento.y}%`,
          width: `${asiento.width}%`,
          height: `${asiento.height}%`,
        },
        pressed && !deshabilitadoAsiento && styles.asientoPresionado,
      ]}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 60 58"
        preserveAspectRatio="xMidYMid meet"
        style={styles.asientoSilueta}
        pointerEvents="none"
      >
        <Path
          d="M15 4 Q9 7 9 15 V31 Q9 38 16 40 L44 40 Q51 38 51 31 V15 Q51 7 45 4 Q30 -1 15 4Z"
          fill={fondo}
          stroke={borde}
          strokeWidth={1.7}
          strokeLinejoin="round"
        />
        <Path d="M17 10 V32 M43 10 V32" fill="none" stroke={detalle} strokeWidth={1.35} strokeLinecap="round" />
        <Path
          d="M13 29 Q12 25 16 24 H44 Q48 25 47 29 L51 40 Q53 45 48 49 L43 53 H17 L12 49 Q7 45 9 40Z"
          fill={fondo}
          stroke={borde}
          strokeWidth={1.7}
          strokeLinejoin="round"
        />
        <Path d="M16 30 Q30 34 44 30 M18 46 Q30 49 42 46" fill="none" stroke={detalle} strokeWidth={1.35} strokeLinecap="round" />
        <Path
          d="M22 52 Q30 49 38 52 L40 55 Q40 58 36 58 H24 Q20 58 20 55Z"
          fill={fondo}
          stroke={borde}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        {noDisponible ? (
          <Path d="M17 24 L43 46 M43 24 L17 46" stroke={colors.seatOccupiedText} strokeWidth={2.8} strokeLinecap="round" />
        ) : null}
        {elegido ? (
          <Path d="M22 34 L27 39 L39 25" stroke={colors.onPrimary} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ) : null}
      </Svg>
      {esConductor ? (
        <Text style={styles.asientoConductorTexto}>C</Text>
      ) : (
        <>
          <Text style={[
            styles.asientoNumero,
            denso && styles.asientoNumeroDenso,
            styles.asientoNumeroPosicion,
            elegido && styles.asientoNumeroElegido,
            ocupadoVisual && styles.asientoNumeroOcupado,
          ]}>
            {numero || numeroAlternativo}
          </Text>
          {reservado || pendiente ? (
            <Text style={styles.asientoEstadoTexto}>{reservado ? 'R' : '…'}</Text>
          ) : null}
        </>
      )}
    </Pressable>
  );
}
