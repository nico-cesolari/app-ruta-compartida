// Archivo: mobile/src/presentation/components/inicio/FechaYPasajerosInicio.tsx
/**
 * Responsabilidad: configura la fecha de salida y la cantidad mínima de pasajeros.
 * No conoce la navegación ni la consulta de viajes.
 */
import type { Dispatch, SetStateAction } from 'react';
import { Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors } from '../../../core/theme/design-system';
import { CalendarPicker, type SeleccionFechas } from '../CalendarPicker';
import { Icono } from '../Icono';
import { styles } from '../../styles/PantallaInicio.styles';
import { useIdioma } from '../../context/IdiomaContext';

interface Props {
  fecha: string;
  fechaManual: boolean;
  desde: string;
  hasta: string;
  calendarResetKey: number;
  solicitudAbrirCalendario: number;
  onChangeFecha: (seleccion: SeleccionFechas) => void;
  pasajeros: string;
  onChangePasajeros: Dispatch<SetStateAction<string>>;
}

const MAXIMO_PASAJEROS = 4;

/** Devuelve una fecha local en formato AAAA-MM-DD sin convertirla a UTC. */
function fechaLocal(): string {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/** Configura salida y pasajeros con jerarquía visual y controles táctiles accesibles. */
export function FechaYPasajerosInicio({
  fecha,
  fechaManual,
  desde,
  hasta,
  calendarResetKey,
  solicitudAbrirCalendario,
  onChangeFecha,
  pasajeros,
  onChangePasajeros,
}: Props) {
  const hoy = fechaLocal();
  const fechaSeleccionada = fechaManual ? fecha : '';
  const { t } = useIdioma();
  const cantidadIngresada = Number(pasajeros);
  const cantidad = Math.max(
    1,
    Math.min(MAXIMO_PASAJEROS, Number.isSafeInteger(cantidadIngresada) ? cantidadIngresada : 1),
  );

  const cambiarPasajeros = (delta: number) => {
    const siguiente = Math.max(1, Math.min(MAXIMO_PASAJEROS, cantidad + delta));
    if (siguiente === cantidad) return;
    void Haptics.selectionAsync().catch(() => undefined);
    onChangePasajeros(String(siguiente));
  };

  return (
    <View style={styles.filaFechaPasajeros}>
      <View style={styles.bloqueFecha}>
        <Text style={styles.etiquetaFechaTexto}>{t('home.departureDate')}</Text>
        <View style={styles.calendarioEnFila}>
          <CalendarPicker
            key={calendarResetKey}
            fecha={fechaSeleccionada}
            desde={desde}
            hasta={hasta}
            placeholder={t('home.chooseDate')}
            compacto
            completada={Boolean(fechaSeleccionada || (desde && hasta))}
            permitirRango
            abrirEnSolicitud={solicitudAbrirCalendario}
            minDate={hoy}
            onChange={onChangeFecha}
          />
        </View>
      </View>

      <View style={styles.chipPasajeros}>
        <View style={styles.etiquetaControl}>
          <Icono nombre="users" tamano={13} color={colors.textMuted} />
          <Text style={styles.chipPasajerosTitulo}>{t('home.passengers')}</Text>
        </View>
        <View style={styles.stepperPasajerosCompacto}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('home.oneLessPassenger')}
            accessibilityHint="El mínimo es de un pasajero."
            accessibilityState={{ disabled: cantidad <= 1 }}
            disabled={cantidad <= 1}
            onPress={() => cambiarPasajeros(-1)}
            style={({ pressed }) => [
              styles.botonStepperCompacto,
              cantidad <= 1 && styles.botonStepperDeshabilitado,
              pressed && cantidad > 1 && styles.botonStepperPresionado,
            ]}
          >
            <Icono nombre="minus" tamano={18} color={cantidad <= 1 ? colors.textMuted : colors.primaryDark} />
          </Pressable>
          <Text
          accessibilityLabel={t('home.passengerCount').replace('{count}', String(cantidad))}
          accessibilityLiveRegion="polite"
          style={styles.valorStepperCompacto}
        >
          {cantidad}
        </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('home.oneMorePassenger')}
            accessibilityHint="El máximo es de cuatro pasajeros."
            accessibilityState={{ disabled: cantidad >= MAXIMO_PASAJEROS }}
            disabled={cantidad >= MAXIMO_PASAJEROS}
            onPress={() => cambiarPasajeros(1)}
            style={({ pressed }) => [
              styles.botonStepperCompacto,
              cantidad >= MAXIMO_PASAJEROS && styles.botonStepperDeshabilitado,
              pressed && cantidad < MAXIMO_PASAJEROS && styles.botonStepperPresionado,
            ]}
          >
            <Icono nombre="plus" tamano={18} color={cantidad >= MAXIMO_PASAJEROS ? colors.textMuted : colors.primaryDark} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
